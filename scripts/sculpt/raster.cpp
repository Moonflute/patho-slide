// Freestanding CPU renderer for WebAssembly. Keep numerical parity with
// src/sculptSoftware.ts, including screen-space sample centres and rounding.
// The host grows memory before accessing offsets returned by reserve/target.
using u8 = unsigned char;
using u32 = unsigned;
using i16 = short;
using usize = __UINTPTR_TYPE__;
extern "C" unsigned char __heap_base;
extern "C" __attribute__((import_module("env"),import_name("atan2"))) double atan2(double,double);

static inline double min(double a,double b){return a<b?a:b;}
static inline double max(double a,double b){return a>b?a:b;}
static inline double min(double a,double b,double c){return min(a,min(b,c));}
static inline double max(double a,double b,double c){return max(a,max(b,c));}
static inline double floor(double x){return __builtin_floor(x);}
static inline double ceil(double x){return __builtin_ceil(x);}
static inline double sqrt(double x){return __builtin_sqrt(x);}
static inline double abs(double x){return __builtin_fabs(x);}
static inline u8 byte(double n){return u8(min(255,max(0,__builtin_nearbyint(n))));}

static usize cursor,workspace,slots[9];
template<class T> static T* take(int count,int slot=-1){
  usize p=(cursor+7)&~usize(7);
  if(slot>=0)slots[slot]=p;
  cursor=p+sizeof(T)*count;
  return reinterpret_cast<T*>(p);
}
static int count,length,types,paletteSize;
static float *pos,*normal,*x,*y,*z,*ao,*tint,*distances,*grain,*tissue,*rgb,*palette,*coefficients;
static int *type,*indices,*front;
static double *m;
static float *depth,*weights;
static u8 *vertices,*finishes,*pattern,*pixels,*ids;
static bool fine;

extern "C" usize addr(int slot){return slots[slot];}
extern "C" usize reserve(int num,int nIndices,int nTypes,int coeffSize,int nColors,int textured,int detail){
  cursor=usize(&__heap_base);
  count=num; length=nIndices; types=nTypes; paletteSize=nColors; fine=detail;
  indices=take<int>(length,1);
  finishes=take<u8>(types,2);
  coefficients=take<float>(coeffSize,3);
  palette=take<float>(paletteSize,4);
  m=take<double>(18,5);
  pos=take<float>(count*3);
  normal=take<float>(count*3);
  ao=take<float>(count);
  tint=take<float>(count);
  type=take<int>(count);
  x=take<float>(count);
  y=take<float>(count);
  z=take<float>(count);
  distances=take<float>(count);
  if(!fine)rgb=take<float>(count*3);
  if(fine){
    grain=take<float>(64*64*64);
    tissue=textured?take<float>(64*64*64):grain;
  }
  // Source bytes are scratch space. Nothing retains these encoded samples
  // after unpacking, so the visibility buffers can use the same memory.
  workspace=cursor;
  vertices=take<u8>(count*12,0);
  if(textured)pattern=take<u8>(64*64*64,6);
  return cursor;
}
extern "C" int unpack(){
  const double scale=1.6/32767;
  for(int i=0;i<count;i++){
    const u8* t=vertices+12*i;
    for(int k=0;k<3;k++){
      pos[3*i+k]=i16(t[2*k]+256*t[2*k+1])*scale;
      normal[3*i+k]=static_cast<signed char>(t[6+k])/127.;
    }
    if(t[9]>=types||4*t[9]+3>=paletteSize)return 0;
    type[i]=4*t[9];
    ao[i]=sqrt(t[10]/255.);
    tint[i]=.845+.31*t[11]/255;
  }
  for(int i=0;i<length;i++)if(unsigned(indices[i])>=unsigned(count))return 0;
  if(fine){
    u32 seed=191923;
    for(int i=0;i<64*64*64;i++){
      seed=1664525u*seed+1013904223u;
      grain[i]=(seed>>24)/255.-.5;
      if(pattern)tissue[i]=pattern[i]/255.;
    }
  }
  return 1;
}
extern "C" usize target(int n,int motion){
  cursor=workspace;
  depth=take<float>(n);
  front=take<int>(n);
  weights=take<float>(2*n);
  pixels=take<u8>(4*n,7);
  ids=take<u8>(motion?0:n,8);
  if(motion&&fine)rgb=take<float>(count*3);
  return cursor;
}
static inline double noise(double x,double y,double z,const float* field=grain){
  const int u=floor(x),v=floor(y),w=floor(z);
  const int x0=u&63,y0=(v&63)<<6,z0=(w&63)<<12;
  const int x1=(u+1)&63,y1=((v+1)&63)<<6,z1=((w+1)&63)<<12;
  const double a=x-u,b=y-v,c=z-w;
  return (1-c)*((1-b)*((1-a)*field[z0+y0+x0]+a*field[z0+y0+x1])+b*((1-a)*field[z0+y1+x0]+a*field[z0+y1+x1]))
        +c*((1-b)*((1-a)*field[z1+y0+x0]+a*field[z1+y0+x1])+b*((1-a)*field[z1+y1+x0]+a*field[z1+y1+x1]));
}

// Interpolated low-detail lighting while the camera is moving.
static void movingColors(bool single){
  const double* matrix=m;
  for(int i=0,p=0;i<count;i++,p+=3){
    const double x=normal[p],y=normal[p+1],z=normal[p+2];
    double X=x*matrix[0]+y*matrix[3]+z*matrix[6];
    double Y=x*matrix[1]+y*matrix[4]+z*matrix[7];
    double Z=x*matrix[2]+y*matrix[5]+z*matrix[8];
    if(Z<0){X=-X;Y=-Y;Z=-Z;}
    const int mat=type[i],k=finishes[mat>>2]*8;
    const double occ=coefficients[k+4]==5? .88+.12*ao[i]:single? .73+.27*ao[i]:.31+.69*ao[i];
    const double wrap=max(0,(-.476*X+.66*Y+.581*Z+.31)/1.31);
    const double fill=max(0,.749*X+.132*Y+.649*Z);
    const double edge=(1-Z)*(1-Z);
    const double rim=max(0,.664*X+.577*Y-.476*Z);
    const double h=max(0,-.268*X+.372*Y+.889*Z),h2=h*h,h4=h2*h2,h8=h4*h4,h16=h8*h8,h32=h16*h16;
    const double side=max(0,.635*X+.49*Y+.597*Z),s2=side*side,s4=s2*s2,s8=s4*s4;
    const double spec=coefficients[k]*(.55*h16+.48*h32+.33*s8)+coefficients[k+1]*(.74*h32*h32+.43*s8*s8*s8);
    const double bounce=coefficients[k+7]*(rim*1.23+.47*edge)*occ;
    const double blood=coefficients[k+2]*(1-wrap)*(.39+edge*.39);
    const double light=tint[i]*occ,gloss=spec*occ*occ;
    rgb[p]=255*(palette[mat]*light*(.296+.753*wrap+.194*fill+.31*blood+.076*edge)+gloss+bounce*.68);
    rgb[p+1]=255*(palette[mat+1]*light*(.271+.729*wrap+.224*fill+.096*blood+.12*edge)+gloss*.963+bounce*.88);
    rgb[p+2]=255*(palette[mat+2]*light*(.31+.708*wrap+.262*fill+.066*blood+.17*edge)+gloss*.908+bounce);
  }
}

// Holds a band of screen-space rows. Endpoints, visibility and clipping are
// evaluated using full image coordinates even on a partial frame.
extern "C" void render(int w,int h,int group,int axis,int cutting,int oblique,int motion,int first,int last){
  const int n=w*(last-first);
  const double sx=m[9],sy=m[10],tx=m[11],ty=m[12],cut=m[13],separation=m[14];
  const double* dir=oblique?m+15:nullptr;
  for(int j=0;j<n;j++){front[j]=-1;depth[j]=-4;}
  const double dx=sx*w/2,dy=-sy*h/2,cx=(tx+1)*w/2-.5,cy=(1-ty)*h/2-.5;
  for(int i=0;i<count;i++){
    const double shift=separation?separation*(palette[type[i]+3]==2? .72:-.28):0;
    const double a=pos[i*3]+shift,b=pos[i*3+1],c=pos[i*3+2]+shift*.51;
    x[i]=(a*m[0]+b*m[3]+c*m[6])*dx+cx;
    y[i]=(a*m[1]+b*m[4]+c*m[7])*dy+cy;
    z[i]=a*m[2]+b*m[5]+c*m[8];
    if(cutting)distances[i]=dir?dir[0]*a+dir[1]*b+dir[2]*c:pos[i*3+axis];
  }
  // Resolve visibility before shading. Store barycentric coordinates only
  // for the closest triangle at each pixel.
  for(int i=0;i<length;i+=3){
    const int a=indices[i],b=indices[i+1],c=indices[i+2];
    if(palette[type[a]+3]<0||(group&&palette[type[a]+3]!=group))continue;
    if(cutting&&distances[a]>cut&&distances[b]>cut&&distances[c]>cut)continue;
    const double ax=x[a],bx=x[b],cx=x[c],ay=y[a],by=y[b],cy=y[c];
    const int x0=max(0,ceil(min(ax,bx,cx))),x1=min(w-1,floor(max(ax,bx,cx)));
    if(x1<x0)continue;
    const int y0=max(first,ceil(min(ay,by,cy))),y1=min(last-1,floor(max(ay,by,cy)));
    if(y1<y0)continue;
    const double det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
    if(abs(det)<.00001)continue;
    const double du=(cy-ay)/det,dv=(ay-by)/det,eu=(ax-cx)/det,ev=(bx-ax)/det;
    const double az=z[a],bz=z[b]-az,cz=z[c]-az;
    const double ac=cutting?distances[a]:0,bc=cutting?distances[b]-ac:0,cc=cutting?distances[c]-ac:0;
    // Clip long rows to their two crossing edges. Superimposed layers
    // (brain and eye) otherwise visit millions of empty bounding-box
    // pixels on each frame. Retain the exact barycentric test at the ends.
    const double wide=x1-x0>=6;
    double xMin=ax,xMid=bx,xMax=cx,yMin=ay,yMid=by,yMax=cy;
    double top=0,bottom=0,full=0;
    if(wide){
      if(yMin>yMid){xMin=bx;xMid=ax;yMin=by;yMid=ay;}
      if(yMid>yMax){xMax=xMid;yMax=yMid;xMid=cx;yMid=cy;}
      if(yMin>yMid){xMid=xMin;yMid=yMin;xMin=cx;yMin=cy;}
      top=yMid==yMin?0:(xMid-xMin)/(yMid-yMin);
      bottom=yMax==yMid?0:(xMax-xMid)/(yMax-yMid);
      full=(xMax-xMin)/(yMax-yMin);
    }
    for(int row=y0;row<=y1;row++){
      int left=x0,right=x1;
      if(wide){
        const double l=xMin+(row-yMin)*full,r=xMid+(row-yMid)*(row<yMid?top:bottom);
        left=max(left,ceil(min(l,r)-.0001));
        right=min(right,floor(max(l,r)+.0001));
      }
      double u=(left-ax)*du+(row-ay)*eu,v=(left-ax)*dv+(row-ay)*ev;
      for(int j=(row-first)*w+left,end=(row-first)*w+right;j<=end;j++,u+=du,v+=dv){
        if(u<0||v<0||u+v>1)continue;
        const double d=az+u*bz+v*cz;
        if(d<=depth[j]||(cutting&&ac+u*bc+v*cc>cut))continue;
        depth[j]=d;
        front[j]=i;
        weights[2*j]=u;
        weights[2*j+1]=v;
      }
    }
  }
  auto* packed=reinterpret_cast<u32*>(pixels);
  if(motion){
    movingColors(group!=0);
    for(int j=0;j<n;j++){
      const int i=front[j];
      if(i<0){packed[j]=0;continue;}
      const int a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
      const double u=weights[j*2],v=weights[j*2+1],r=1-u-v;
      pixels[j*4]=byte(rgb[a]*r+rgb[b]*u+rgb[c]*v);
      pixels[j*4+1]=byte(rgb[a+1]*r+rgb[b+1]*u+rgb[c+1]*v);
      pixels[j*4+2]=byte(rgb[a+2]*r+rgb[b+2]*u+rgb[c+2]*v);
      pixels[j*4+3]=byte(255);
    }
    return;
  }
  for(int j=0;j<n;j++){
    const int i=front[j];
    if(i<0){packed[j]=0;ids[j]=0;continue;}
    const int a=indices[i],b=indices[i+1],c=indices[i+2],mat=type[a];
    ids[j]=u8(palette[mat+3]);
    const double u=weights[j*2],v=weights[j*2+1],r=1-u-v;
    const int A=a*3,B=b*3,C=c*3;
    const double nx=normal[A]*r+normal[B]*u+normal[C]*v;
    const double ny=normal[A+1]*r+normal[B+1]*u+normal[C+1]*v;
    const double nz=normal[A+2]*r+normal[B+2]*u+normal[C+2]*v;
    double X=nx*m[0]+ny*m[3]+nz*m[6],Y=nx*m[1]+ny*m[4]+nz*m[7],Z=nx*m[2]+ny*m[5]+nz*m[8];
    if(Z<0){X=-X;Y=-Y;Z=-Z;}
    const int material=finishes[mat>>2]*8;
    const double specular=coefficients[material],coat=coefficients[material+1];
    const double scatter=coefficients[material+2],profile=coefficients[material+4];
    const double edgeLight=coefficients[material+7];
    double base=tint[a]*r+tint[b]*u+tint[c]*v;
    double warm=0,reflect=1;
    if(fine&&coefficients[material+6]>0){
      const double px=pos[A]*r+pos[B]*u+pos[C]*v;
      const double py=pos[A+1]*r+pos[B+1]*u+pos[C+1]*v;
      const double pz=pos[A+2]*r+pos[B+2]*u+pos[C+2]*v;
      const double cloud=noise(px*4.7,py*4.7,pz*4.7);
      const double field=noise(px*18+cloud,py*18,pz*18);
      const double detail=noise(px*84,py*84,pz*84);
      const double fineGrain=noise(px*278,py*278,pz*278);
      const double contrast=coefficients[material+6],relief=coefficients[material+3];
      double a=.112*field+.086*detail+.103*fineGrain;
      double b=.127*cloud-.062*detail+.063*fineGrain;
      const double tone=cloud*.19+field*.19+detail*.135+fineGrain*.084;
      base*=1+contrast*tone;
      warm=contrast*(field*.13+cloud*.24+detail*.052);
      reflect=1+contrast*(cloud*.48+detail*.41+fineGrain*.56);
      if(profile==2||profile==3){
        const double q=64*coefficients[material+5];
        const double x=px*q+field*1.16+cloud*3.2,y=py*q+detail*.65+field,z=pz*q+cloud*2.64+field*.65;
        const double lobe=noise(x,y,z,tissue);
        const double gutter=max(0,1-4*lobe);
        const double power=profile==2? .16:.083;
        a+=(lobe-noise(x+.95,y,z+.32,tissue))*power;
        b+=(lobe-noise(x,y+.95,z-.23,tissue))*power;
        base*=1+power*(.64*lobe-.165-.18*gutter);
        warm+=power*(.22*gutter-.15*lobe);
        reflect*=.74+.78*lobe;
      }else if(profile==1){
        const double q=coefficients[material+5];
        const double streak=noise(px*24*q+cloud,(py+.37*px+.18*pz+px*py*.17)*118*q-field*1.58,pz*38*q+field);
        base*=1+.083*streak;
        b+=streak*.116;
      }else if(profile==4){
        const double x=px-.039,y=py-.006,d=sqrt(x*x+y*y),t=atan2(y,x);
        const double rays=noise(t*55,3,d*8)+.46*noise(t*134,4,d*29);
        const double margin=min(1,max(0,(d-.32)/.075));
        base*=(1.08+.92*rays)*(1-.58*margin);
        warm+=.49*rays+.33-.91*d;
      }
      X+=relief*(a*m[0]+b*m[3]+detail*.055*m[6]);
      Y+=relief*(a*m[1]+b*m[4]+detail*.055*m[7]);
      Z+=relief*(a*m[2]+b*m[5]+detail*.055*m[8]);
    }
    const double mag=1/sqrt(.0001+X*X+Y*Y+Z*Z);
    X*=mag;
    Y*=mag;
    Z=abs(Z*mag);
    const double incidence=-.476*X+.66*Y+.581*Z;
    const double wrap=max(0,(incidence+.31)/1.31);
    const double fill=max(0,.749*X+.132*Y+.649*Z);
    const double edge=(1-Z)*(1-Z);
    const double rim=max(0,.664*X+.577*Y-.476*Z);
    const double h=max(0,-.268*X+.372*Y+.889*Z),h2=h*h,h4=h2*h2,h8=h4*h4,h16=h8*h8,h32=h16*h16;
    const double side=max(0,.635*X+.49*Y+.597*Z),s2=side*side,s4=s2*s2,s8=s4*s4;
    const double mask=max(.24,min(1.55,reflect));
    const double broad=specular*(.55*h16+.48*h32+.33*s8);
    const double sharp=coat*(h32*h32*h32*h32+(.51*s8*s8*s8*s8));
    const double spec=(broad+sharp)*mask;
    const double bounce=edgeLight*(rim*1.23+.47*edge);
    const double blood=scatter*(1-wrap)*(.39+edge*.39);
    const double visibility=ao[a]*r+ao[b]*u+ao[c]*v;
    const double occ=profile==5? .88+.12*visibility:group? .73+.27*visibility:.31+.69*visibility;
    const double light=base*occ;
    const double sideLight=bounce*occ,reflected=spec*occ*occ;
    pixels[j*4]=byte(255*(palette[mat]*light*(.296+.753*wrap+.194*fill+.31*blood+.076*edge)*(1+.16*warm)+reflected+sideLight*.68));
    pixels[j*4+1]=byte(255*(palette[mat+1]*light*(.271+.729*wrap+.224*fill+.096*blood+.12*edge)*(1-.78*warm)+reflected*.963+sideLight*.88));
    pixels[j*4+2]=byte(255*(palette[mat+2]*light*(.31+.708*wrap+.262*fill+.066*blood+.17*edge)*(1-.61*warm)+reflected*.908+sideLight));
    pixels[j*4+3]=byte(255);
  }
}
