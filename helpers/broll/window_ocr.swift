// windows            list on-screen windows as JSON lines {id, pid, app, title, x, y, w, h}
// displays           list screens as JSON lines {x, y, w, h}
// ocr <img> [<img>]  read every image with Apple Vision, JSON lines {file, text, box:[x,y,w,h] in px, h: image height}
// film <window id> <seconds> <out.mov>   record that window alone, without the mouse pointer (macOS 15 or later)
import AVFoundation
import CoreGraphics
import Foundation
import ImageIO
import ScreenCaptureKit
import Vision

func emit(_ o: [String: Any]) { print(String(data: try! JSONSerialization.data(withJSONObject: o), encoding: .utf8)!) }
let args = Array(CommandLine.arguments.dropFirst())
if args.first == "windows" {
    let all = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
    for w in all where (w["kCGWindowLayer"] as? Int) == 0 {
        guard let b = w["kCGWindowBounds"] as? [String: Double] else { continue }
        emit(["id": w["kCGWindowNumber"] ?? 0, "pid": w["kCGWindowOwnerPID"] ?? 0, "app": w["kCGWindowOwnerName"] ?? "", "title": w["kCGWindowName"] ?? "", "x": b["X"]!, "y": b["Y"]!, "w": b["Width"]!, "h": b["Height"]!])
    }
} else if args.first == "displays" {
    var ids = [CGDirectDisplayID](repeating: 0, count: 16), n: UInt32 = 0
    CGGetActiveDisplayList(16, &ids, &n)
    for d in ids.prefix(Int(n)) { let b = CGDisplayBounds(d); emit(["x": b.minX, "y": b.minY, "w": b.width, "h": b.height]) }
} else if args.first == "ocr" {
    for f in args.dropFirst() {
        guard let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: f) as CFURL, nil), let img = CGImageSourceCreateImageAtIndex(s, 0, nil) else { fputs("unreadable \(f)\n", stderr); exit(2) }
        // Vision shrinks a large image before reading it and then misreads sharp text, so read overlapping tiles at full size.
        let W = img.width, H = img.height, tw = min(W, 1300), th = min(H, 700)
        func starts(_ n: Int, _ t: Int, _ lap: Int) -> [Int] { n <= t ? [0] : Array(stride(from: 0, to: n - t, by: t - lap)) + [n - t] }
        for y in starts(H, th, 120) { for x in starts(W, tw, 300) {
            guard let tile = img.cropping(to: CGRect(x: x, y: y, width: tw, height: th)) else { fputs("ocr failed \(f)\n", stderr); exit(2) }
            let req = VNRecognizeTextRequest(); req.recognitionLevel = .accurate; req.usesLanguageCorrection = false; req.minimumTextHeight = 0.01
            do { try VNImageRequestHandler(cgImage: tile).perform([req]) } catch { fputs("ocr failed \(f): \(error)\n", stderr); exit(2) }
            for o in req.results ?? [] { guard let t = o.topCandidates(1).first else { continue }
                let b = o.boundingBox, l = b.minX * Double(tw), r = b.maxX * Double(tw), top = (1 - b.maxY) * Double(th), bot = (1 - b.minY) * Double(th)
                if (y > 0 && top < 16) || (y + th < H && bot > Double(th) - 16) { continue } // cut across by a tile edge: whole in the next tile
                var ws = t.string.split(separator: " ")
                if x > 0 && l < 12 && !ws.isEmpty { ws.removeFirst() }
                if x + tw < W && r > Double(tw) - 12 && !ws.isEmpty { ws.removeLast() }
                if !ws.isEmpty { emit(["file": f, "text": ws.joined(separator: " "), "box": [l + Double(x), top + Double(y), r - l, bot - top], "h": H]) }
            }
        } }
        emit(["file": f, "done": true])
    }
} else if args.first == "film", args.count == 4, let id = UInt32(args[1]), let secs = Double(args[2]) {
    final class Done: NSObject, SCRecordingOutputDelegate {
        func recordingOutputDidFinishRecording(_ o: SCRecordingOutput) { exit(0) }
        func recordingOutput(_ o: SCRecordingOutput, didFailWithError e: Error) { fputs("film failed: \(e)\n", stderr); exit(2) }
    }
    _ = CGMainDisplayID() // connects this command-line tool to the window server, which ScreenCaptureKit needs
    let done = Done()
    do {
        guard let win = try await SCShareableContent.excludingDesktopWindows(true, onScreenWindowsOnly: true).windows.first(where: { $0.windowID == id }) else { fputs("no window \(id)\n", stderr); exit(2) }
        let filter = SCContentFilter(desktopIndependentWindow: win), c = SCStreamConfiguration(), k = Double(filter.pointPixelScale)
        c.width = Int(filter.contentRect.width * k); c.height = Int(filter.contentRect.height * k)
        c.showsCursor = false; c.ignoreShadowsSingleWindow = true; c.minimumFrameInterval = CMTime(value: 1, timescale: 60)
        let out = SCRecordingOutputConfiguration(); out.outputURL = URL(fileURLWithPath: args[3]); out.outputFileType = .mov; out.videoCodecType = .hevc
        let stream = SCStream(filter: filter, configuration: c, delegate: nil)
        try stream.addRecordingOutput(SCRecordingOutput(configuration: out, delegate: done))
        try await (stream.startCapture as () async throws -> Void)() // spelled out, or Swift picks the version that drops the error
        try await Task.sleep(for: .seconds(secs))
        try await (stream.stopCapture as () async throws -> Void)()
        try await Task.sleep(for: .seconds(10)) // Done exits first
        fputs("film never finished writing\n", stderr); exit(2)
    } catch { fputs("film failed: \(error)\n", stderr); exit(2) }
} else { fputs("usage: windows | displays | ocr <img>... | film <window id> <seconds> <out.mov>\n", stderr); exit(2) }
