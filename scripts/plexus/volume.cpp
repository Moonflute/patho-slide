// Orthographic emission and independent-channel MIP for calibrated fluorescence.
// The 2D optical sections are displayed separately from the raw channel planes.
// Input: 768-byte LUT, matrix, and three arrays, all with X varying fastest.
using U=unsigned;
using B=unsigned char;
extern "C" B __heap_base;
extern "C" U start(){return (U(&__heap_base)+15u)&~15u;}

struct V {
  float x,y,z;
  V operator +(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator *(float a)const{return {x*a,y*a,z*a};}
  V operator -(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V mul(V b)const{return {x*b.x,y*b.y,z*b.z};}
};
inline float high(float a,float b){return a>b?a:b;}
inline float low(float a,float b){return a<b?a:b;}
inline float clamp(float a,float hi){return high(0,low(a,hi));}
inline float ab(float a){return __builtin_fabsf(a);}
inline float inv(float a){return ab(a)<1.e-7f?1.e7f:1.f/a;}
inline float floorf(float a){return __builtin_floorf(a);}
inline float biggest(V a){return high(a.x,high(a.y,a.z));}
inline float smallest(V a){return low(a.x,low(a.y,a.z));}
inline U byte(float a){return U(clamp(a+.5f,255));}
inline U rgb(float a,float b,float c){return byte(a)|(byte(b)<<8)|(byte(c)<<16);}
inline U grey(B v){return v*65793u;}
inline U palette(B a,B b,B c){
  return rgb(a+(20*b+183*c)/255.f,(85*a+181*b+229*c)/255.f,(54*a+41*c)/255.f+b);
}

static int w,h,d,wh,size;
static float aspect;
static const B *lut,*raw;
static U *intensity,*material;
static inline int index(int x,int y,int z){return x+y*w+z*wh;}
extern "C" U init(int x,int y,int z,float ratio){
  w=x;h=y;d=z;wh=w*h;size=wh*d;aspect=ratio;
  lut=(B*)start();
  raw=lut+832;
  intensity=(U*)(raw+size*3);
  material=intensity+size;
  return U(material+size);
}
static inline int row(const B* a,int l,int r){return a[l]+4*a[0]+a[r];}
static inline B blur(const B* a,int l,int r,int up,int down){
  return B((row(a+up,l,r)+4*row(a,l,r)+row(a+down,l,r)+18)/36);
}
inline int strength(int i){return intensity[i]>>24;}
static void prepareSurface();
extern "C" void prepare(int filtering,int mono,int projection){
  for(int j=0;j<d*h;j++){
    int y=j%h,up=y?-w:0,down=y+1<h?w:0;
    for(int x=0;x<w;x++){
      int l=x?-1:0,r=x+1<w?1:0,i=j*w+x;
      const B* p=raw+i;
      B a=lut[filtering?blur(p,l,r,up,down):p[0]];
      B b=lut[256+(filtering?blur(p+size,l,r,up,down):p[size])];
      B c=lut[512+(filtering?blur(p+2*size,l,r,up,down):p[2*size])];
      U m=a>b?a:b;m=m>c?m:c;
      intensity[i]=U(a)|(U(b)<<8)|(U(c)<<16)|(m<<24);
    }
  }
  if(projection==2){prepareSurface();return;}
  if(projection)return;
  // A weak fixed oblique light for orientation. Its gradient and opacity
  // are derived only from enabled channels and are never used for measurement.
  for(int j=0;j<d*h;j++){
    int y=j%h,z=j/h;
    int up=y?-w:0,down=y+1<h?w:0,back=z?-wh:0,front=z+1<d?wh:0;
    for(int x=0;x<w;x++){
      int i=j*w+x;
      U v=intensity[i],a=v&255,b=(v>>8)&255,c=(v>>16)&255,m=v>>24;
      if(m<=24){material[i]=0;continue;}
      float gx=strength(x?i-1:i)-strength(x+1<w?i+1:i);
      float gy=strength(i+up)-strength(i+down);
      float gz=(strength(i+back)-strength(i+front))/aspect;
      float light=(-.42f*gx-.63f*gy+.65f*gz)/__builtin_sqrtf(gx*gx+gy*gy+gz*gz+1450.f);
      float f=m*(1.f/255.f),alpha=f*f;
      alpha=alpha*(.35f+.65f*f);
      float shade=(.94f+.36f*light)*alpha/__builtin_sqrtf(f);
      U col=mono?grey(m):palette(a,b,c);
      material[i]=rgb((col&255)*shade,((col>>8)&255)*shade,((col>>16)&255)*shade)|(byte(alpha*255)<<24);
    }
  }
}

// Interpolate four unsigned channels in pairs. Fraction is in [0,256].
static inline U blend(U a,U b,U fraction){
  constexpr U mask=0x00ff00ff,half=0x00800080;
  U ra=((a&mask)*(256-fraction)+(b&mask)*fraction+half)>>8;
  U gb=((a>>8&mask)*(256-fraction)+(b>>8&mask)*fraction+half);
  return (ra&mask)|(gb&~mask);
}
static inline U trilinear(const U* a,V p,int loX,int hiX,int loY,int hiY,int loZ,int hiZ){
  float x=high(loX,low(p.x,hiX)),y=high(loY,low(p.y,hiY)),z=high(loZ,low(p.z,hiZ));
  int u=int(x),v=int(y),t=int(z);
  int r=u<hiX?1:0,b=v<hiY?w:0,f=t<hiZ?wh:0;
  a+=index(u,v,t);
  if(!(a[0]|a[r]|a[b]|a[b+r]|a[f]|a[f+r]|a[f+b]|a[f+b+r]))return 0;
  U dx=U(256.f*(x-u)+.5f),dy=U(256.f*(y-v)+.5f),dz=U(256.f*(z-t)+.5f);
  U front=blend(blend(a[0],a[r],dx),blend(a[b],a[b+r],dx),dy);
  a+=f;
  U back=blend(blend(a[0],a[r],dx),blend(a[b],a[b+r],dx),dy);
  return blend(front,back,dz);
}
static inline int nearest(V p){
  return index(int(clamp(p.x+.5f,w-1)),int(clamp(p.y+.5f,h-1)),int(clamp(p.z+.5f,d-1)));
}

#include "shading.h"

template<bool fine, bool projection>
static void trace(U dest,int width,int height,int first,int end,float factor,float centerX,float centerY,
                  int axis,int from,int to,int mono,int threshold){
  auto *image=(U*)dest,*picked=image+width*height;
  const float* m=(float*)(lut+768);
  V u{m[0],m[1],m[2]/aspect},v{m[3],m[4],m[5]/aspect},ray{m[6],m[7],m[8]/aspect};
  V origin{.5f*(w-1),.5f*(h-1),.5f*(d-1)};
  int x0=axis==0?from:0,x1=axis==0?to:w-1;
  int y0=axis==1?from:0,y1=axis==1?to:h-1;
  int z0=axis==2?from:0,z1=axis==2?to:d-1;
  V edge{x0-.5f,y0-.5f,z0-.5f},far{x1+.5f,y1+.5f,z1+.5f};
  V invDir{inv(ray.x),inv(ray.y),inv(ray.z)};
  float rate=biggest({ab(ray.x),ab(ray.y),ab(ray.z)});
  const U* grid=projection?intensity:material;
  for(int y=first;y<end;y++){
    V row=origin+v*((y+.5f-centerY)/factor);
    for(int x=0;x<width;x++){
      const int i=y*width+x;
      const V p=row+u*((x+.5f-centerX)/factor);
      V a=(edge-p).mul(invDir),b=(far-p).mul(invDir);
      float back=biggest({low(a.x,b.x),low(a.y,b.y),low(a.z,b.z)});
      float face=smallest({high(a.x,b.x),high(a.y,b.y),high(a.z,b.z)});
      if(face<=back){image[i]=0xff000000;picked[i]=0;continue;}
      float delta=face-back;
      int count=int(high(1,__builtin_ceilf(delta*rate*(fine?1.f:.52f)-.00015f)));
      float step=delta/count;
      V at=p+ray*(face-.5f*step),inc=ray*(-step);
      float r=0,g=0,blue=0,trans=1.f,best=0;
      U idx=0;
      float weight=low(.86f,.52f*step);
      for(int t=0;t<count;t++,at=at+inc){
        U q=fine?trilinear(grid,at,x0,x1,y0,y1,z0,z1):grid[nearest(at)];
        if(!q)continue;
        float k=q>>24,red=q&255,green=(q>>8)&255,last=(q>>16)&255;
        if(threshold){
          if(k>=threshold){
            V hit=at;
            if(fine&&t){
              V prev=at-inc;
              float left=density(prev);
              hit=prev+inc*clamp((threshold-left)/high(k-left,.0001f),1);
            }
            idx=nearest(hit)+1;
            U lit=shaded(hit,ray,u,v,threshold,mono,axis,from,to,t==0);
            r=lit&255;g=(lit>>8)&255;blue=(lit>>16)&255;
            break;
          }
        }else if(projection){
          r=high(r,red);g=high(g,green);blue=high(blue,last);
          if(k>best){best=k;idx=nearest(at)+1;}
        }else{
          float contribution=trans*weight;
          r+=red*contribution;g+=green*contribution;blue+=last*contribution;
          if(k*trans>best){best=k*trans;idx=nearest(at)+1;}
          trans-=k*(1.f/255.f)*contribution;
          if(trans<.007f)break;
        }
      }
      U rgbValue;
      if(threshold)rgbValue=rgb(r,g,blue);
      else if(projection)rgbValue=mono?grey(high(r,high(g,blue))):palette(r,g,blue);
      else rgbValue=rgb(r*1.19f,g*1.19f,blue*1.19f);
      image[i]=0xff000000|rgbValue;
      picked[i]=idx;
    }
  }
}

extern "C" void draw(U dest,int width,int height,int first,int end,float factor,float cx,float cy,
                      int axis,int from,int to,int mono,int fine,int projection,int threshold){
  auto fn=projection?(fine?trace<true,true>:trace<false,true>):(fine?trace<true,false>:trace<false,false>);
  fn(dest,width,height,first,end,factor,cx,cy,axis,from,to,mono,threshold);
}
