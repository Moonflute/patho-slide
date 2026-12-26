// Orthographic renderer for the CellMap glomerular EM fields. Coordinates
// address voxel centres. The cut faces read the original volume directly.
// Everything else is an intensity surface for spatial orientation, not a
// traced or classified cell model. Freestanding wasm32, one field per worker.
using U=unsigned;
using B=unsigned char;
using I=signed char;
extern "C" B __heap_base;
extern "C" U start(){return (U(&__heap_base)+15u)&~15u;}

struct V {
  float x,y,z;
  V operator +(V v)const{return {x+v.x,y+v.y,z+v.z};}
  V operator -(V v)const{return {x-v.x,y-v.y,z-v.z};}
  V operator *(float a)const{return {x*a,y*a,z*a};}
};
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline float absf(float v){return __builtin_fabsf(v);}
static inline float low(float a,float b){return a<b?a:b;}
static inline float high(float a,float b){return a>b?a:b;}
static inline float bound(float t,float n){return low(n,high(0,t));}
static inline float mix(float a,float b,float f){return a+(b-a)*f;}
static inline B value(float v){return B(bound(v+.5f,255));}
static inline float inv(float x){return absf(x)<1.e-8f?1.e8f:1.f/x;}
static inline float lane(V p,int a){return a==0?p.x:a==1?p.y:p.z;}
static inline void set(V &p,int a,float t){if(a==0)p.x=t;else if(a==1)p.y=t;else p.z=t;}

static int W,H,D,P,Xtiles,Ytiles;
static V limit;
// Volume memory layout: immutable original, working surface and block minima.
static B *raw,*smooth,*minimum;
static inline int index(int x,int y,int z){return x+y*W+z*P;}
static inline int tile(int x,int y,int z){return x+Xtiles*(y+Ytiles*z);}

// [1 2 1] on each axis with clamped boundary samples.
static void blurX(const B *src,B *dest){
  for(int row=0;row<H*D;row++){
    const int a=row*W,end=a+W-1;
    dest[a]=B((3*src[a]+src[a+1]+2)>>2);
    for(int i=a+1;i<end;i++)dest[i]=B((src[i-1]+src[i]*2+src[i+1]+2)>>2);
    dest[end]=B((src[end-1]+3*src[end]+2)>>2);
  }
}
static void blurOther(const B *src,B *dst,int n,int stride){
  for(int row=0;row<W*H*D;row+=n*stride)
    for(int k=0;k<n;k++){
      const int d=row+k*stride,a=k==0?d:d-stride,c=k==n-1?d:d+stride;
      for(int j=0;j<stride;j++)dst[d+j]=B((src[a+j]+2*src[d+j]+src[c+j]+2)>>2);
    }
}
extern "C" U prepare(int w,int h,int d,int passes){
  W=w;H=h;D=d;P=w*h;
  limit=V{float(w-1),float(h-1),float(d-1)};
  raw=(B*)(start()+64);
  smooth=raw+P*d;
  B* other=smooth+P*d;
  const B* src=raw;
  for(int i=0;i<passes;i++){
    B* one=(passes-i)%2?smooth:other;
    B* two=one==smooth?other:smooth;
    blurX(src,one);
    blurOther(one,two,H,W);
    blurOther(two,one,D,P);
    src=one;
  }
  // Include the next sample on each positive face for trilinear sampling.
  // This conservative bound is independent of the chosen intensity.
  Xtiles=(W+7)/8;Ytiles=(H+7)/8;
  const int nz=(D+7)/8;
  minimum=other;
  for(int z=0;z<nz;z++)for(int y=0;y<Ytiles;y++)for(int x=0;x<Xtiles;x++){
    B m=255;
    int x1=8*x+9<W?8*x+9:W,y1=8*y+9<H?8*y+9:H,z1=8*z+9<D?8*z+9:D;
    for(int k=z*8;k<z1;k++)for(int j=y*8;j<y1;j++){
      const B *p=smooth+index(0,j,k);
      for(int i=x*8;i<x1;i++)m=m<p[i]?m:p[i];
    }
    minimum[tile(x,y,z)]=m;
  }
  return (U(minimum)+Xtiles*Ytiles*nz+15u)&~15u;
}
static inline V clip(V p){return {bound(p.x,limit.x),bound(p.y,limit.y),bound(p.z,limit.z)};}
static inline int nearest(V p){return index(int(p.x+.5f),int(p.y+.5f),int(p.z+.5f));}
static inline float sample(const B *a,V p){
  int x=int(p.x),y=int(p.y),z=int(p.z);
  x-=x>=W-1;y-=y>=H-1;z-=z>=D-1;
  const float fx=p.x-x,fy=p.y-y,fz=p.z-z;
  a+=index(x,y,z);
  float lo=mix(mix(a[0],a[1],fx),mix(a[W],a[W+1],fx),fy);
  a+=P;
  float hi=mix(mix(a[0],a[1],fx),mix(a[W],a[W+1],fx),fy);
  return mix(lo,hi,fz);
}
static inline V normal(V p,float r){
  const V x{r,0,0},y{0,r,0},z{0,0,r};
  V n{sample(smooth,clip(p+x))-sample(smooth,clip(p-x)),
      sample(smooth,clip(p+y))-sample(smooth,clip(p-y)),
      sample(smooth,clip(p+z))-sample(smooth,clip(p-z))};
  return n*(1.f/__builtin_sqrtf(dot(n,n)+.0001f));
}
static inline bool slab(float p,float u,float a,float b,float &near,float &far){
  if(absf(u)>5.e7f)return p>=a&&p<=b;
  float t=(a-p)*u,s=(b-p)*u;
  near=high(near,low(t,s));far=low(far,high(t,s));
  return near<=far;
}
static inline float toEdge(float p,int i,float u){
  return absf(u)>5.e7f?1.e7f:(8*(i+(u>0))-p)*u;
}
struct Shade {I x,y,z; B material;};
static inline U rgb(float r,float g,float b){return U(value(r))|(U(value(g))<<8)|(U(value(b))<<16)|0xff000000u;}

// Ambient occlusion in the plane of the image. Compare adjacent visible
// surfaces to the local tangent plane. Leave the EM cut faces untouched.
static void shade(int w,int h,float zoom,U *color,const float *depth,const Shade *s){
  constexpr int dx[]={3,-3,0,0,6,-6,6,-6,16,-16,0,0,21,-21,21,-21};
  constexpr int dy[]={0,0,3,-3,6,6,-6,-6,0,0,16,-16,21,21,-21,-21};
  constexpr float scale[]={3,8.485281f,16,29.698485f};
  for(int y=0,q=0;y<h;y++)for(int x=0;x<w;x++,q++){
    const Shade face=s[q];
    if(!face.material)continue;
    float ao=0;
    for(int j=0;j<16;j++){
      int a=x+dx[j],b=y+dy[j];
      if(a<0||a>=w||b<0||b>=h)continue;
      const int k=b*w+a;
      if(!color[k])continue;
      float z=(depth[q]-depth[k])*zoom;
      float r=scale[j>>2],d=r*r+z*z;
      float front=(face.x*dx[j]+face.y*dy[j]+face.z*z)/126.f;
      float occ=high(0,front-.18f*r)/__builtin_sqrtf(d);
      ao+=occ/(1.f+.00031f*d);
    }
    float lum=high(.44f,1.f-.067f*ao);
    U c=color[q];
    color[q]=rgb((c&255)*lum,((c>>8)&255)*lum,((c>>16)&255)*lum);
  }
}

template<bool fine> static void draw(U pointer,int w,int h,int axis,int slice,int reverse,int mode,int y0,int y1){
  const float *cam=(float*)start();
  V right{cam[0],cam[1],cam[2]},down{cam[3],cam[4],cam[5]},dir{cam[6],cam[7],cam[8]};
  const float zoom=cam[9],threshold=cam[10],black=cam[11],gain=cam[12];
  V inverse{inv(dir.x),inv(dir.y),inv(dir.z)};
  V origin=limit*.5f,lo{},hi=limit;
  if(axis>=0){
    if(reverse)set(hi,axis,float(slice));
    else set(lo,axis,float(slice));
  }
  U *pixels=(U*)pointer,*hits=pixels+w*h;
  float *depth=(float*)(hits+w*h);
  Shade *shading=(Shade*)(depth+w*h);
  if(!y0){
    __builtin_memset((void*)pixels,0,8*w*h);
    if(fine)__builtin_memset((void*)shading,0,4*w*h);
  }
  const float step=fine?.83f:1.72f;
  for(int y=y0,q=y0*w;y<y1;y++){
    V startPos=origin+down*((y+.5f-h*.5f-cam[14])/zoom);
    for(int x=0;x<w;x++,q++){
      V o=startPos+right*((x+.5f-w*.5f-cam[13])/zoom);
      float near=-10000,far=10000;
      if(!slab(o.x,inverse.x,lo.x,hi.x,near,far)||
         !slab(o.y,inverse.y,lo.y,hi.y,near,far)||
         !slab(o.z,inverse.z,lo.z,hi.z,near,far))continue;
      float t=near;
      V p=clip(o+dir*t);
      // A complete block face or an exposed edge of tissue on a cut.
      if(mode||sample(smooth,p)<=threshold){
        float lum=bound((sample(raw,p)-black)*gain,255);
        pixels[q]=rgb(lum,lum,lum);
        hits[q]=nearest(p)+1;
        depth[q]=t;
        continue;
      }
      int last=-1;
      float previous=near;
      for(int i=0;t<=far&&i<1900;i++){
        int a=int(p.x)>>3,b=int(p.y)>>3,c=int(p.z)>>3;
        int id=tile(a,b,c);
        if(last!=id&&minimum[id]>threshold){
          const float jump=low(toEdge(p.x,a,inverse.x),low(toEdge(p.y,b,inverse.y),toEdge(p.z,c,inverse.z)));
          previous=t+high(0,jump-.0005f);
          t+=high(.001f,jump+.001f);
          p=clip(o+dir*t);
          continue;
        }
        last=id;
        float lum=fine?sample(smooth,p):smooth[nearest(p)];
        if(lum<=threshold){
          if(fine){
            for(int j=0;j<3;j++){
              float m=(t+previous)*.5f;
              if(sample(smooth,clip(o+dir*m))<=threshold)t=m;
              else previous=m;
            }
            p=clip(o+dir*t);
          }
          V n=normal(p,fine?1.65f:2.2f);
          float nx=dot(n,right),ny=dot(n,down),nz=bound(-dot(n,dir),1);
          float key=bound(-nx*.445f-ny*.56f+nz*.696f,1);
          float fill=bound(.72f*nx+.27f*ny+.64f*nz,1);
          float gloss=bound(-.242f*nx-.303f*ny+.922f*nz,1);
          gloss*=gloss;gloss*=gloss;gloss*=gloss;gloss*=gloss;
          float distance=bound((t+120)*.0033f,1);
          float ambient=1-distance*.26f;
          float light=ambient*(54+126*key+28*nz);
          float shine=38*gloss+23*fill;
          pixels[q]=rgb(light*1.06f+shine,light*.95f+shine+4,light*.82f+shine+fill*10+8);
          hits[q]=nearest(p)+1;
          depth[q]=t;
          if(fine)shading[q]={I(126*nx),I(126*ny),I(126*nz),1};
          break;
        }
        previous=t;
        t+=step;
        p=clip(o+dir*t);
      }
    }
  }
  if(fine&&!mode&&y1==h)shade(w,h,zoom,pixels,depth,shading);
}

extern "C" void paint(U pointer,int w,int h,int axis,int slice,int reverse,int mode,int fine,int y0,int y1){
  if(fine)draw<true>(pointer,w,h,axis,slice,reverse,mode,y0,y1);
  else draw<false>(pointer,w,h,axis,slice,reverse,mode,y0,y1);
}
