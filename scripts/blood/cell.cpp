// Offline, freestanding software renderer for one traced teaching model.
// Vertex positions, cut surfaces and particle centres share the photo basis.
// Colour and shadow are illustrative. They are never applied to source pixels.
using uint=unsigned;
using byte=unsigned char;
using schar=signed char;
using usize=__UINTPTR_TYPE__;
extern "C" byte __heap_base;
extern "C" usize start(){return (usize(&__heap_base)+15)&~usize(15);}
static inline float lo(float a,float b){return a<b?a:b;}
static inline float hi(float a,float b){return a>b?a:b;}
static inline float sat(float a){return lo(1,hi(0,a));}
static inline float mix(float a,float b,float t){return a+(b-a)*t;}
static inline float square(float a){return a*a;}
static inline float pow4(float a){return square(square(a));}
static inline float pow8(float a){return square(pow4(a));}
static inline int up(float v){return (int)__builtin_ceilf(hi(0,v));}
static inline int down(float v,int limit){return (int)__builtin_floorf(lo(limit-1,v));}
static inline float root(float a){return __builtin_sqrtf(hi(0,a));}
static inline float mag(float a){return __builtin_fabsf(a);}
struct V{
  float x,y,z;
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(float a)const{return {x*a,y*a,z*a};}
};
static inline V mix(V a,V b,float t){return a+(b-a)*t;}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V norm(V a){return a*(1/root(hi(1.e-9f,dot(a,a))));}
static inline V pigment(uint a){return {float((a>>16)&255),float((a>>8)&255),float(a&255)};}
static inline uint chan(float a){return uint(lo(255,hi(0,a+.5f)));}
static inline uint rgba(V c){return 0xff000000u|(chan(c.z)<<16)|(chan(c.y)<<8)|chan(c.x);}
struct Basis{
  V a,b,c;
  V rotate(V p)const{return {dot(a,p),dot(b,p),dot(c,p)};}
  V world(float x,float y,float z)const{return a*x+b*y+c*z;}
};
struct Vertex{V p,n;};
struct Particle{V p;float r,type,tint;};
struct Interval{float front,back,top,bottom;};
#include "assemble.hpp"
struct Hit{
  float z;
  schar x,y,w;
  byte type;
  V normal()const{return V{float(x),float(y),float(w)}*(1/126.f);}
  void save(float depth,V dir,byte t=0){
    z=depth;x=schar(dir.x*126);y=schar(dir.y*126);w=schar(dir.z*126);type=t;
  }
};
struct Frame{
  Basis camera;
  float cx,cy,scale,cut,opacity,extent;
  V normal;
};
static int width,height,count,level,active,dense;
static bool fine;
static float inv;
static V shades[5];
static Hit *wall,*nucleus,*dots;
static Vertex *tmp;
static uint *pixels;
static byte *ids,*mist,*blur;
static Frame view;
static V plane;
static float *limitZ;
static bool away;
static Interval *grid;
static int gridSize;
static constexpr float nil=-4;

static V project(V q){
  V a=view.camera.rotate(q);
  return {view.cx+view.scale*a.x,view.cy-view.scale*a.y,a.z};
}

// Cull rear facets. At a clipping plane the exposed material comes from
// the original solid interval, independent of triangle winding or opacity.
static void paintSurface(Hit *target,const Vertex *src,int size,const uint *indices,int length){
  for(int i=0;i<size;i++){
    tmp[i].p=project(src[i].p);
    tmp[i].n=view.camera.rotate(src[i].n);
  }
  for(int j=0;j<length;j+=3){
    const Vertex &a=tmp[indices[j]],&b=tmp[indices[j+1]],&c=tmp[indices[j+2]];
    V u=b.p-a.p,v=c.p-a.p;
    float det=u.x*v.y-u.y*v.x;
    if(det>=-1.e-8f)continue;
    float front=hi(a.p.z,hi(b.p.z,c.p.z));
    int l=up(lo(a.p.x,lo(b.p.x,c.p.x))),r=down(hi(a.p.x,hi(b.p.x,c.p.x)),width);
    int t=up(lo(a.p.y,lo(b.p.y,c.p.y))),bottom=down(hi(a.p.y,hi(b.p.y,c.p.y)),height);
    if(l>r||t>bottom)continue;
    float recip=1/det;
    V na=b.n-a.n,nb=c.n-a.n;
    for(int y=t;y<=bottom;y++){
      float dy=y-a.p.y,m1=dy*v.x,m2=dy*u.x;
      for(int x=l;x<=r;x++){
        Hit &h=target[y*width+x];
        if(h.z>front)continue;
        float dx=x-a.p.x;
        float s=(dx*v.y-m1)*recip,d=(m2-dx*u.y)*recip;
        if(s<-.00003f||d<-.00003f||s+d>1.00003f)continue;
        float z=a.p.z+s*u.z+d*v.z;
        if(z<=h.z)continue;
        if(level&&(away?z<limitZ[y*width+x]:z>limitZ[y*width+x]))continue;
        h.save(z,a.n+na*s+nb*d);
      }
    }
  }
}

static inline float rand(uint &seed){
  seed=seed*1664525+1013904223;
  return float(seed>>12)*(1.f/1048576.f);
}
static void particles(const Particle *list,int n){
  uint seed=894231;
  for(int i=0;i<n;i++){
    const auto &p=list[i];
    // Oblate granules with different axes. Intersect the actual ellipsoid
    // in camera space so its projected outline changes continuously on orbit.
    V axis=view.camera.rotate(norm({rand(seed)-.5f,rand(seed)-.5f,rand(seed)-.5f}));
    float e=.16f+rand(seed)*1.43f;
    if(!(active&(p.type==4?8:4)))continue;
    if(p.type==4)e*=.23f;
    V a=project(p.p);
    float z=view.cut-dot(view.normal,p.p);
    if(z<-p.r||(level==2&&z>p.r))continue;
    float r=p.r*view.scale;
    int top=up(a.y-r),bottom=down(a.y+r,height);
    int material=(int(p.type)-2)*64+int(120*(p.tint-.73f));
    float scale=1/(1+e*axis.z*axis.z),k=e*scale;
    for(int y=top;y<=bottom;y++){
      float dy=a.y-y,u=square(r)-square(dy),q=root(u);
      int l=up(a.x-q),end=down(a.x+q,width);
      for(int x=l;x<=end;x++){
        Hit &h=dots[y*width+x];
        float dx=x-a.x,t=dx*axis.x+dy*axis.y;
        float span=(u-square(dx)-k*t*t)*scale;
        if(span<0)continue;
        float far=-k*axis.z*t,size=root(span),nearZ=far+size;
        if(a.z+nearZ*inv<h.z)continue;
        const float cut=level?limitZ[y*width+x]:2;
        if(away?a.z+nearZ*inv<cut:a.z+(far-size)*inv>cut)continue;
        if(!away&&cut<a.z+nearZ*inv)h.save(cut,plane,byte(material));
        else if(level!=2){
          V n={dx,dy,nearZ};
          h.save(a.z+nearZ*inv,norm(n+axis*(e*dot(n,axis))),byte(material));
        }
      }
    }
  }
}

static inline Interval lerp(Interval a,Interval b,float t){
  return {mix(a.front,b.front,t),mix(a.back,b.back,t),mix(a.top,b.top,t),mix(a.bottom,b.bottom,t)};
}
static void section(){
  const float mid=.5f*(gridSize-1),s=mid/view.extent;
  const float slope=mag(plane.z)<1.e-5f?(away?-1.e5f:1.e5f):1/plane.z;
  for(int y=0;y<height;y++){
    float dy=(view.cy-y)*inv;
    for(int x=0;x<width;x++){
      int at=y*width+x;
      float dx=(x-view.cx)*inv;
      float depth=level==2?view.cut:(view.cut-dx*plane.x-dy*plane.y)*slope;
      limitZ[at]=depth;
      if(away||mag(depth)>1.8f)continue;
      V p=view.camera.world(dx,dy,depth);
      float a=mid+p.x*s,b=mid-p.y*s;
      if(a<0||b<0||a>=gridSize-1||b>=gridSize-1)continue;
      int i=int(a),j=int(b),f=j*gridSize+i;
      Interval band=lerp(lerp(grid[f],grid[f+1],a-i),lerp(grid[f+gridSize],grid[f+gridSize+1],a-i),b-j);
      if((active&1)&&p.z<=band.front&&p.z>=band.back)wall[at].save(depth,plane);
      if((active&2)&&p.z<=band.top&&p.z>=band.bottom)nucleus[at].save(depth,plane);
    }
  }
}

// All texture sampling is in object space, including the cut surface. A
// static periodic field avoids hashing or allocating noise on every pose.
static schar cloud[65*65*65];
static bool prepared;
static void prepare(){
  if(prepared)return;
  uint state=64123;
  for(int i=0;i<65*65*65;i++){
    int a=i%65,b=(i/65)%65,c=i/(65*65);
    int j=(a%64)+65*((b%64)+65*(c%64));
    state=state*1664525u+1013904223u;
    cloud[i]=j==i?schar(state>>24):cloud[j];
  }
  prepared=true;
}
static inline float noise(V p,float scale){
  V a=p*scale+V{386.125f,392.31f,410.58f};
  int x=int(a.x),y=int(a.y),z=int(a.z);
  const schar *d=cloud+(x&63)+65*((y&63)+65*(z&63));
  float u=a.x-x,v=a.y-y,w=a.z-z;
  u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
  float down=mix(mix(d[0],d[1],u),mix(d[65],d[66],u),v);
  d+=65*65;
  return mix(down,mix(mix(d[0],d[1],u),mix(d[65],d[66],u),v),w)*(1/128.f);
}
static int offsets[16],maxR;
static void rings(){
  // Two offset rings. Use a short kernel at high zoom so edge shading stays local.
  constexpr float u[16]={1,.71f,0,-.71f,-1,-.71f,0,.71f, .92f,.38f,-.38f,-.92f,-.92f,-.38f,.38f,.92f};
  constexpr float v[16]={0,.71f,1,.71f,0,-.71f,-1,-.71f, .38f,.92f,.92f,.38f,-.38f,-.92f,-.92f,-.38f};
  maxR=int(lo(46,hi(3,view.scale*.058f)));
  for(int i=0;i<16;i++){
    float r=i<8?maxR*.394f:maxR;
    int x=int(u[i]*r+(u[i]>0?.5f:-.5f)),y=int(v[i]*r+(v[i]>0?.5f:-.5f));
    offsets[i]=y*width+x;
  }
}
static inline float occlude(int idx,float z){
  if(!fine||level==2)return 1;
  int x=idx%width;
  if(x<maxR||x>=width-maxR)return 1;
  float occ=0;
  for(int i=0;i<16;i++){
    int j=idx+offsets[i];
    if(uint(j)>=uint(count))continue;
    float delta=hi(dots[j].z,nucleus[j].z)-z;
    if(delta>.009f&&delta<.214f){
      float weight=i<8?44.f:21.f;
      occ+=sat((delta-.009f)*weight)*sat(1.24f-5.8f*delta);
    }
  }
  return 1-.026f*occ;
}

static constexpr V key={-.458f,.638f,.619f},halfKey={-.254f,.355f,.9f};
static constexpr V rim={.778f,.6f,-.178f},white={255,249,245};
static constexpr V cool={.72f,.865f,1};
static inline V illuminate(V base,V n,float gloss,float wet){
  float keyLight=sat((dot(n,key)+.31f)*.76f);
  float bounce=sat(dot(n,{.788f,-.234f,.566f}));
  float edge=square(1-mag(n.z));
  float sky=sat(dot(n,rim));
  float shine=sat(dot(n,halfKey));
  float broad=pow8(shine);
  float spot=pow4(square(broad));
  float reflex=pow8(sat(dot(n,{.35f,.57f,.741f})));
  float f=.314f+.695f*keyLight+.129f*bounce+.108f*edge;
  return base*f+cool*(15*edge+48*sky*sky)+V{1,.963f,.97f}*
    (gloss*(.51f*broad+.47f*reflex+.52f*square(broad))+wet*spot);
}
static V chromatin(V p,V n,bool cap){
  V color=shades[1];
  if(fine){
    // Rotate successive octaves in the cell frame. Axis-aligned sections
    // of a single noise grid produced square patches of condensed chromatin.
    const V q={.8f*p.x-.6f*p.z,.36f*p.x+.8f*p.y+.48f*p.z,
      .48f*p.x-.6f*p.y+.64f*p.z};
    float field=noise(p,7.2f),rough=noise(q,19.4f),grain=noise(p,83.f),grain2=noise(q,177.f);
    float strand=noise({q.z+.018f*field,q.x+.026f*rough,q.y-.016f*field},42.f);
    float clump=sat(.54f+.67f*rough+.43f*field+.57f*strand+.34f*grain-.14f*grain2);
    float speck=grain2*.089f+grain*.131f;
    if(cap){
      float t=.927f+.445f*(.5f-clump)+speck;
      return color*t+V{54,45,62}*square(1-clump)+V{2,0,10};
    }
    V variation={strand*.098f+grain*.08f,grain2*.098f-rough*.043f,field*.06f+grain*.064f};
    n=norm(n+view.camera.rotate(variation));
    color=color*(1.07f-.32f*clump+.17f*field+speck)+V{29,25,26}*(1-clump);
  }
  return illuminate(color,n,24,13);
}
static V granule(V normal,byte type,bool cap){
  int m=2+(type>>6);
  V base=shades[m]*(.73f+float(type&63)/120.f);
  if(cap)return base*1.06f+V{8,0,6};
  if(m==4){
    // A vacuole-like clearing. Shade as a recess.
    V n=V{-normal.x,-normal.y,normal.z};
    return illuminate(base,n,25,47)+cool*(16*square(normal.z));
  }
  return illuminate(base,normal,24,33);
}
static V shell(V p,V n,bool cap){
  V tint=shades[0];
  if(fine){
    float larg=noise(p,4.8f),a=noise(p,18),b=noise(p,89),c=noise(p,221);
    float body=cap?.085f:.058f;
    tint=tint*(1+body*larg+.069f*a+.061f*b+.047f*c)+V{11,-6,-4}*(larg+b*.49f);
    if(!cap)n=norm(n+view.camera.rotate({.16f*b+.081f*c,.104f*a-.138f*c,.15f*larg+.04f*c}));
  }
  if(cap)return tint*1.012f+V{3,1,1};
  return illuminate(tint,n,25,37);
}

// Soft extinction inside the cytoplasm. Project low-frequency coverage
// separately from surface lighting so highlights won't be mistaken for edges.
static void soften(int r,int stride,int other,int length,int lines,byte *src,byte *out){
  float invK=1.f/(r*2+1);
  for(int j=0;j<lines;j++){
    int a=j*other,sum=(r+1)*src[a];
    for(int x=1;x<=r;x++)sum+=src[a+x*stride];
    for(int x=0;x<length;x++){
      out[a+x*stride]=byte(sum*invK+.5f);
      sum+=int(src[a+int(lo(length-1,x+r+1))*stride])-int(src[a+int(hi(0,x-r))*stride]);
    }
  }
}
static int shadow(){
  if(!(active&1)||level==2)return 0;
  int r=int(lo(lo(width,height)-1,lo(35,hi(1,view.scale*.038f))));
  if(!r)return 0;
  for(int i=0;i<count;i++)mist[i]=nucleus[i].z>nil?243:dots[i].z>nil?174:0;
  int n=fine?2:1;
  for(int j=0;j<n;j++){
    soften(r,1,width,width,height,mist,blur);
    soften(r,width,1,height,width,blur,mist);
  }
  return r;
}
static void resolve(){
  rings();
  int r=shadow();
  for(int y=0;y<height;y++){
    float dy=(view.cy-y)*inv;
    for(int x=0;x<width;x++){
      int i=y*width+x;
      const Hit &s=wall[i],&a=nucleus[i],&b=dots[i];
      bool coat=s.z>nil,core=a.z>nil,bead=b.z>a.z;
      if(!coat&&!core&&!bead){pixels[i]=0;ids[i]=0;continue;}
      float dx=(x-view.cx)*inv;
      V color{},under{};
      float z=hi(a.z,b.z),occlusion=occlude(i,z);
      int id=0;
      float shade=r?mist[int(hi(0,y-r))*width+int(hi(0,x-r*.57f))]*(1/255.f):0;
      float contact=r?mist[i]*(1/255.f):0;
      float depthLimit=level?limitZ[i]:2;
      bool cut=s.z==depthLimit;
      if(coat){
        V p=view.camera.world(dx,dy,s.z),n=norm(s.normal());
        color=shell(p,n,cut);
        under=color;
        if(!cut){
          color=color*(1-.44f*shade-.2f*contact)+shades[1]*(.18f*shade+.073f*contact);
          float edge=pow4(1-mag(n.z));
          color=color*(.947f-.33f*edge)+V{41,35,49}*edge;
        }
        id=1;
      }
      if(core){
        V pigment=chromatin(view.camera.world(dx,dy,a.z),norm(a.normal()),a.z==depthLimit);
        color=pigment;
        id=2;
      }
      if(bead){
        V n=norm(b.normal());
        if(fine&&b.z!=depthLimit){
          V p=view.camera.world(dx,dy,b.z);
          n=norm(n+view.camera.rotate({.14f*noise(p,44),.17f*noise(p,88),.091f*noise(p,143)}));
        }
        V dotColor=granule(n,b.type,b.z==depthLimit);
        float amount=core?(dense?.935f:.153f):1;
        if(b.z==depthLimit||b.type>=128)amount=1;
        if(core&&fine&&b.z!=depthLimit)amount*=.81f+.19f*mag(n.z);
        if(core)color=mix(color,dotColor,amount);
        else color=dotColor;
        if(amount>.45f)id=b.type>=128?4:3;
      }
      if(core||bead){
        color=color*occlusion;
        if(coat){
          float gap=hi(0,s.z-z);
          if(cut){
            float veil=z==depthLimit?0:sat(.68f+2.26f*gap);
            color=mix(color,under,veil);
            if(veil>.5f)id=1;
          }else{
            float edge=pow4(1-mag(s.w/126.f));
            float opacity=view.opacity;
            float depth=sat(.61f*gap);
            if(!core&&bead){
              color=color*(1-.25f*shade-.18f*depth)+shades[1]*(.032f*shade);
              opacity+=lo(.53f,gap*.356f);
              under=under*(1-.34f*shade-.24f*contact)+shades[1]*(.16f*shade+.067f*contact);
            }
            else opacity+=lo(.147f,gap*.11f);
            color=mix(color,under,sat(opacity+edge*.92f));
            if(view.opacity>.84f)id=1;
          }
        }
      }
      bool onSurface=cut||a.z==depthLimit||b.z==depthLimit;
      if(level==1&&onSurface)color=color*(.81f+.19f*mag(plane.z));
      if(onSurface)id|=128;
      pixels[i]=rgba(color);
      ids[i]=byte(id);
    }
  }
}

extern "C" usize paint(int w,int h,usize geometry,usize scratch,int quality,int mode,int mask,int heavy){
  prepare();
  width=w;height=h;count=w*h;fine=quality;level=mode;active=mask;dense=heavy;
  view=*reinterpret_cast<Frame*>(start());
  inv=1/view.scale;
  const uint *table=reinterpret_cast<const uint*>(geometry);
  gridSize=int(table[0]);
  for(int j=0;j<4;j++)shades[j]=pigment(table[j+1]);
  shades[4]={199,210,229};
  grid=(Interval*)(table+10);
  auto balls=(const Particle*)(grid+gridSize*gridSize);
  auto outer=(const Vertex*)(balls+table[5]);
  auto surface=(const uint*)(outer+table[6]);
  auto inner=(const Vertex*)(surface+table[7]);
  auto lobes=(const uint*)(inner+table[8]);
  tmp=(Vertex*)scratch;
  wall=(Hit*)(tmp+(table[6]>table[8]?table[6]:table[8]));
  nucleus=wall+count;
  dots=nucleus+count;
  limitZ=(float*)(dots+count);
  pixels=(uint*)(limitZ+count);
  ids=(byte*)(pixels+count);
  plane=view.camera.rotate(view.normal);
  away=level&&plane.z<0;
  mist=ids+count;blur=mist+count;
  for(int i=0;i<count;i++)wall[i].z=nucleus[i].z=dots[i].z=nil;
  if(level)section();
  if(level!=2){
    if(active&1)paintSurface(wall,outer,table[6],surface,table[7]);
    if(active&2)paintSurface(nucleus,inner,table[8],lobes,table[9]);
  }
  if(active&12)particles(balls,table[5]);
  resolve();
  return usize(pixels);
}
