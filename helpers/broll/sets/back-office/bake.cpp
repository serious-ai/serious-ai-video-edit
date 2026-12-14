// Offline diffuse transport. Cosine-weighted paths, cached at mesh vertices
// between bounces. Direct solar radiance is only used as a bounce source.
#include <algorithm>
#include <atomic>
#include <cstdio>
#include <cmath>
#include <vector>
#include <thread>
#include <cstdlib>
#include <chrono>
using namespace std;
struct V {
 float x,y,z;
 float& operator[](int i){return (&x)[i];}
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 V operator*(V b)const{return{x*b.x,y*b.y,z*b.z};}
 V operator*(float b)const{return{x*b,y*b,z*b};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return{y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V unit()const{return (*this)*(1.f/sqrtf(max(dot(*this),1.e-24f)));}
};
V lo(V a,V b){return{min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V hi(V a,V b){return{max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
struct Vertex { V p,n,c; float rough,type,u,v; };
struct Tri { int a,b,c; V p,e,f,mid; };
struct Node {V l,h;int first,last,left,right,axis;};
vector<Node> tree;vector<Vertex> mesh;vector<Tri> tris;
int build(int first,int last){
 int id=tree.size();tree.push_back({});
 Node n={{100,100,100},{-100,-100,-100},first,last,-1,-1,0};
 V ml=n.l,mh=n.h;
 for(int i=first;i<last;i++){
  auto&t=tris[i];ml=lo(ml,t.mid);mh=hi(mh,t.mid);
  n.l=lo(n.l,t.p+lo({},lo(t.e,t.f)));n.h=hi(n.h,t.p+hi({},hi(t.e,t.f)));
 }
 n.l=n.l-V{.000001,.000001,.000001};n.h=n.h+V{.000001,.000001,.000001};
 if(last-first>6){
  V w=mh-ml; int k=w.x>w.y?0:1;if(w.z>w[k])k=2;
  float cut=(ml[k]+mh[k])*.5f;
  int mid=partition(tris.begin()+first,tris.begin()+last,[&](Tri&t){return t.mid[k]<cut;})-tris.begin();
  if(mid==first||mid==last)mid=(first+last)/2;
  n.axis=k;n.left=build(first,mid);n.right=build(mid,last);
 }
 tree[id]=n;return id;
}
struct Hit{int id=-1;float u=0,v=0,d=20;};
Hit trace(V p,V d,bool any=false){
 V inv={1.f/(d.x+1e-15f),1.f/(d.y+1e-15f),1.f/(d.z+1e-15f)};
 int stack[96]={0},top=1;Hit hit;
 while(top){
  auto &n=tree[stack[--top]];
  V a=(n.l-p)*inv,b=(n.h-p)*inv,l=lo(a,b),h=hi(a,b);
  if(max(max(l.x,l.y),max(.000012f,l.z))>min(min(h.x,h.y),min(hit.d,h.z)))continue;
  if(n.left>=0){bool neg=d[n.axis]<0;stack[top++]=neg?n.left:n.right;stack[top++]=neg?n.right:n.left;continue;}
  for(int i=n.first;i<n.last;i++){
   auto&t=tris[i];V q=d.cross(t.f);float det=q.dot(t.e);if(fabsf(det)<1e-12f)continue;
   V s=p-t.p;float invD=1.f/det,u=s.dot(q)*invD;if(u<0||u>1)continue;
   V m=s.cross(t.e);float v=m.dot(d)*invD;if(v<0||u+v>1)continue;
   float dist=m.dot(t.f)*invD;
   if(dist>.000012f&&dist<hit.d){hit={i,u,v,dist};if(any)return hit;}
  }
 }
 return hit;
}
const V sun=V{-1,.395,.72}.unit(), solar={5.1f,2.79f,1.23f},sky={1.23f,1.78f,2.65f};
int main(int argc,char**argv){
 auto start=chrono::steady_clock::now();FILE*in=fopen(argv[1],"rb");int n,ni;
 fread(&n,4,1,in);fread(&ni,4,1,in);mesh.resize(n);fread(mesh.data(),sizeof(Vertex),n,in);
 vector<vector<int>> edges(n);
 for(int i=0;i<ni;i+=3){
  int idx[3];fread(idx,4,3,in);int a=idx[0],b=idx[1],c=idx[2];
  if(mesh[a].type==13)continue;
  V p=mesh[a].p,q=mesh[b].p,r=mesh[c].p;
  tris.push_back({a,b,c,p,q-p,r-p,(p+q+r)*(1.f/3)});
  for(int j=0;j<3;j++)edges[idx[j]].push_back(idx[(j+1)%3]);
 }
 fclose(in);build(0,tris.size());
 vector<V> direct(n),radiance(n),acc(n),curr(n),tmp(n);
 auto parallel=[&](auto fn){
  atomic<int> si(0);vector<thread> workers;
  for(unsigned j=0;j<min(14u,max(4u,thread::hardware_concurrency()));j++)
   workers.emplace_back([&](){for(;;){int b=si.fetch_add(128);if(b>=n)break;for(int i=b;i<min(n,b+128);i++)fn(i);}});
  for(auto&t:workers)t.join();
 };
 parallel([&](int i){
  auto&m=mesh[i];V p=m.p+m.n*.00015f;
  float cosine=max(0.f,m.n.dot(sun));
  if(cosine>0&&trace(p,sun,true).id<0)direct[i]=solar*cosine*m.c;
  if(m.type==8)direct[i]=V{.32,.49,.69};
  radiance[i]=direct[i];
 });
 for(int pass=0;pass<3;pass++){
  int count=max(8,atoi(argv[3])>>pass);
  parallel([&](int i){
   auto&m=mesh[i];V normal=m.n,p=m.p+normal*.00011f;
   V a=normal.cross(fabsf(normal.y)>.95f?V{0,0,1}:V{0,1,0}).unit(),b=normal.cross(a),L={};
   unsigned h=(unsigned(i)+1)*2654435761u+pass*344353u;h=(h^(h>>16))*2246822519u;h^=h>>13;
   float offset=h*(6.2831853f/4294967296.f);
   for(int k=0;k<count;k++){
    float r=(k+.5f)/count,phi=offset+k*2.39996323f;
    V d=normal*sqrtf(1-r)+(a*cosf(phi)+b*sinf(phi))*sqrtf(r);
    Hit hit=trace(p,d);
    if(hit.id<0){
     if(pass==0&&d.x<0&&p.x>-2.62)L=L+sky*(.76f+.32f*d.y);
    }else{
     auto&t=tris[hit.id];
     L=L+radiance[t.a]*(1-hit.u-hit.v)+radiance[t.b]*hit.u+radiance[t.c]*hit.v;
    }
   }
   curr[i]=L*(1.f/count);
  });
  for(int it=0;it<3;it++){
   parallel([&](int i){
    V v=curr[i]*2.f;float sum=2;
    for(int k:edges[i]){
     float w=max(0.f,mesh[i].n.dot(mesh[k].n));
     v=v+curr[k]*w;sum+=w;
    }
    tmp[i]=v*(1.f/sum);
   });
   tmp.swap(curr);
  }
  for(int i=0;i<n;i++){acc[i]=acc[i]+curr[i];radiance[i]=mesh[i].c*curr[i];}
  fprintf(stderr,"Bounce %d at %.2fs\n",pass+1,chrono::duration<double>(chrono::steady_clock::now()-start).count());
 }
 FILE*out=fopen(argv[2],"wb");
 for(auto c:acc)for(int j=0;j<3;j++)fputc(min(255,int(sqrtf(c[j])*147+.5f)),out);
 fclose(out);
}
