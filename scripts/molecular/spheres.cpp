// Freestanding WebAssembly equivalent of src/molecular/raster.ts.
// The JS host reserves a bounded contiguous workspace before any draw.
using u32 = unsigned;
using usize = __UINTPTR_TYPE__;
extern "C" unsigned char __heap_base;
static inline double lo(double a,double b){return a<b?a:b;}
static inline double hi(double a,double b){return a>b?a:b;}
static inline double sq(double v){return v*v;}
static inline int lower(double a){return int(hi(0,__builtin_ceil(a)));}
static inline int upper(double a,int n){return int(lo(n-1,__builtin_floor(a)));}
static inline double root(double a){return __builtin_sqrt(a);}
struct Ball{double x,y,z,r,rgb,shade;};
struct Link{double a,b,r;};
static int width,height;
static Ball *balls;
static Link *rods;
static u32 *pixels;
static float *depth;
extern "C" usize start(){return (usize(&__heap_base)+15)&~usize(15);}

static inline void light(int i,double z,double x,double y,double n,u32 c,double shade){
  if(depth[i]>z)return;
  depth[i]=float(z);
  double key=hi(0,-.42*x-.59*y+.69*n);
  double rim=hi(0,.73*x-.61*y-.3*n);
  double shine=hi(0,-.229*x-.32*y+.919*n);
  double spec=sq(sq(sq(sq(sq(shine)))))*116*shade;
  double f=shade*(.38+key*.57+n*.14+rim*.38);
  u32 r=u32(lo(255,(c>>16)*f+spec+2)),g=u32(lo(255,((c>>8)&255)*f+spec+3)),b=u32(lo(255,(c&255)*f+spec+6));
  pixels[i]=0xff000000u|(b<<16)|(g<<8)|r;
}

static void drawBall(const Ball &p){
  int top=lower(p.y-p.r),bottom=upper(p.y+p.r,height);
  double inv=1/p.r;
  for(int j=top;j<=bottom;j++){
    double y=j-p.y,rr=sq(p.r)-sq(y),span=root(rr);
    int x0=lower(p.x-span),x1=upper(p.x+span,width);
    for(int i=x0;i<=x1;i++){
      int index=j*width+i;
      if(depth[index]>p.z+span)continue;
      double x=i-p.x,z=root(rr-x*x);
      light(index,p.z+z,x*inv,y*inv,z*inv,u32(p.rgb),p.shade);
    }
  }
}

static void drawBond(const Ball &a,const Ball &b,double r){
  double dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,len=root(dx*dx+dy*dy);
  if(len<.001)return;
  double inv=1/root(len*len+dz*dz),slope=dz*inv,front=len*inv,ux=dx/len,uy=dy/len;
  int top=lower(lo(a.y,b.y)-r),bottom=upper(hi(a.y,b.y)+r,height);
  int left=lower(lo(a.x,b.x)-r),right=upper(hi(a.x,b.x)+r,width);
  double k=1/r;
  for(int j=top;j<=bottom;j++){
    double y=j-a.y;
    for(int i=left;i<=right;i++){
      double x=i-a.x,lateral=y*ux-x*uy;
      if(__builtin_fabs(lateral)>r)continue;
      double s=x*ux+y*uy,q=root(r*r-lateral*lateral);
      double foot=s+q*slope;
      if(foot<0||foot>len)continue;
      double z=a.z+(s*slope+q)/front;
      const Ball &end=foot<len*.5?a:b;
      light(j*width+i,z,-(lateral*uy+ux*slope*q)*k,(lateral*ux-uy*slope*q)*k,
            front*q*k,u32(end.rgb),end.shade);
    }
  }
}

static void occlusion(int radius,const int *offsets){
  const double threshold=radius*.16,scale=1./radius;
  const int count=width*height;
  for(int y=0;y<height;y++)for(int x=radius;x<width-radius;x++){
    int i=y*width+x;
    u32 c=pixels[i];
    if(!c)continue;
    double z=depth[i]+threshold,hits=0;
    for(int j=0;j<14;j++){
      int p=i+offsets[j];
      if(u32(p)>=u32(count))continue;
      double d=depth[p]-z;
      if(d>0&&d<radius*3)hits+=lo(1,lo(d*scale*2.2,3-d*scale));
    }
    if(hits==0)continue;
    double t=1-.031*hits;
    pixels[i]=0xff000000u|(u32(((c>>16)&255)*t)<<16)|(u32(((c>>8)&255)*t)<<8)|u32((c&255)*t);
  }
}

extern "C" usize paint(int w,int h,int n,int m,int radius){
  width=w;height=h;
  balls=reinterpret_cast<Ball*>(start());
  rods=reinterpret_cast<Link*>(balls+n);
  int *order=reinterpret_cast<int*>(rods+m),*offsets=order+n;
  pixels=reinterpret_cast<u32*>(offsets+14);
  depth=reinterpret_cast<float*>(pixels+w*h);
  for(int i=0;i<w*h;i++){
    pixels[i]=0;
    depth[i]=-__builtin_inff();
  }
  for(int i=0;i<n;i++)drawBall(balls[order[i]]);
  for(int i=0;i<m;i++){
    const Link &r=rods[i];
    drawBond(balls[int(r.a)],balls[int(r.b)],r.r);
  }
  if(radius)occlusion(radius,offsets);
  return usize(pixels);
}
