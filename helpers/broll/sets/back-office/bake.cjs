const fs=require('fs'),vm=require('vm'),cp=require('child_process'),os=require('os'),path=require('path')
process.chdir(__dirname)
const T=vm.runInThisContext(fs.readFileSync('vendor/three.js','utf8')+';THREE')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'office-'))
const raw=path.join(dir,'geometry')
function bake(name,clearAisle){
 const {data,ind,nv}=require('./room.js')(T,clearAisle)
 console.log(name,nv,'vertices',ind.length/3,'triangles')
 fs.writeFileSync(raw,Buffer.concat([Buffer.from(new Uint32Array([nv,ind.length]).buffer),Buffer.from(data.buffer),Buffer.from(ind.buffer)]))
 cp.execFileSync(dir+'/bake',[raw,dir+'/light',process.argv[2]||'64'],{stdio:'inherit'})
 const bytes=fs.readFileSync(dir+'/light')
 if(bytes.length!==nv*3)throw Error('Invalid light data')
 return 'window.'+name+'="'+bytes.toString('base64')+'";\n'
}
try{
 cp.execFileSync('clang++',['-O3','-ffast-math','-std=c++17','bake.cpp','-o',dir+'/bake'])
 fs.writeFileSync('light.js',bake('officeLight',false)+bake('aisleLight',true))
}finally{
 fs.rmSync(dir,{recursive:true})
}
