// Build the cell directly in the renderer's linear memory. Only the two
// interpolated photo traces and the per-cell teaching parameters cross the
// worker boundary. The section, geometry and picking share these intervals.
namespace build {
static inline double min(double a,double b){return a<b?a:b;}
static inline double max(double a,double b){return a>b?a:b;}
static inline double sq(double a){return a*a;}
static inline double lerp(double a,double b,double t){return a+(b-a)*t;}
static inline double unit(double x){return min(1,max(0,x));}
static inline double fade(double t){return t*t*t*(t*(6*t-15)+10);}
static inline int ceil(double x){return int(__builtin_ceil(x));}
static inline int floor(double x){return int(__builtin_floor(x));}
static inline double sqrt(double a){return __builtin_sqrt(a);}
static inline void require(bool ok){if(!ok)__builtin_trap();}

struct Random {
  uint state;
  double next(){
    state=state*1664525u+1013904223u;
    return double(state)/4294967296.;
  }
};
struct Config {
  double resolution,extent,seed,shell,core,reach,folds,count,small,large;
  double mono,platelet,outer,inner,colors[4],heavy,reserved;
};
struct Point{double x,y;};
struct Surface {
  const Config &cfg;
  const int n,size;
  const double step;
  float *table;
  explicit Surface(const Config &q):cfg(q),n(int(q.resolution)),size(n*n),step(q.extent*2/(n-1)){}
  // Precise distances near the spline and a two-pass chamfer transform
  // inside. Propagate the sign separately to keep thin bridges intact.
  void distances(const Point *p,int len,float *dist,byte *flags,float *next){
    for(int i=0;i<size;i++){flags[i]=0;dist[i]=float(n);}
    for(int j=0;j<len;j++){
      const auto &a=p[j],&b=p[j+1==len?0:j+1];
      const double x=a.x,y=a.y,dx=b.x-x,dy=b.y-y;
      const double span=sq(dx)+sq(dy),factor=span?1/span:1;
      require(x>=0&&x<n-1&&y>=0&&y<n-1);
      for(int t=ceil(min(y,b.y));t<max(y,b.y);t++){
        const int l=ceil(x+dx*(t-y)/dy);
        require(l>=0&&l<n&&t>=0&&t<n);
        flags[t*n+l]^=1;
      }
      const int l=max(0,floor(min(x,b.x))-2),r=min(n-1,ceil(max(x,b.x))+2);
      const int top=max(0,floor(min(y,b.y))-2),end=min(n-1,ceil(max(y,b.y))+2);
      for(int v=top;v<=end;v++)for(int u=l;u<=r;u++){
        const double t=unit(((u-x)*dx+(v-y)*dy)*factor);
        float &d=dist[v*n+u];
        d=float(min(d,sqrt(sq(u-x-dx*t)+sq(v-y-dy*t))));
      }
    }
    constexpr double diag=1.4142135623730951;
    for(int j=n+1;j<size-n-1;j++)
      dist[j]=float(min(dist[j],min(1+min(dist[j-1],dist[j-n]),diag+min(dist[j-n-1],dist[j-n+1]))));
    for(int j=size-n-2;j>n;j--)
      dist[j]=float(min(dist[j],min(1+min(dist[j+1],dist[j+n]),diag+min(dist[j+n-1],dist[j+n+1]))));
    int inside=0;
    const double scale=(n-1)/(2*cfg.extent);
    for(int i=0;i<size;i++){
      inside^=flags[i];
      dist[i]=next[i]=float(dist[i]*((inside?1.:-1.)/scale));
    }
    for(int k=0;k<6;k++){
      for(int i=n+1;i<size-n-1;i++)next[i]=dist[i]>1.5/scale?
        float((dist[i]*4.+dist[i-1]+dist[i+1]+dist[i+n]+dist[i-n])*.125):dist[i];
      auto saved=dist;dist=next;next=saved;
    }
  }
  inline double noise(double x,double y,double scale)const{
    x=x*scale+117.92;y=y*scale+117.51;
    int a=floor(x),b=floor(y),i=a&255,j=(a+1)&255,l=(b&255)*256,r=((b+1)&255)*256;
    double u=fade(x-a);
    return lerp(lerp(table[i+l],table[j+l],u),lerp(table[i+r],table[j+r],u),fade(y-b));
  }
  void relief(Interval *v,const float *hull,const float *nuc){
    Random gen={uint(cfg.seed)};
    for(int i=0;i<65536;i++)table[i]=float(gen.next()*2-1);
    for(int j=0;j<n;j++)for(int i=0;i<n;i++){
      int m=j*n+i;
      double d=hull[m],a=nuc[m];
      if(d<-.04){v[m]={-1,1,-1,1};continue;}
      double x=i*step-cfg.extent,y=cfg.extent-j*step;
      double l=noise(x,y,2.4),u=x*.745+y*.667+l*.064,w=y*.745-x*.667-l*.045;
      double r=noise(u,w,4.18),q=noise(.65*w+.759*u,.65*u-.759*w,10.2);
      double h=noise(x+r*.023,y,24),micro=noise(u+q*.008,w+r*.033,39);
      double z=l*.046+r*.022+q*.012,edge=.43+.57*(1-unit(d*3.3));
      double ht=d<=0?3*d:cfg.shell*sqrt(max(0,d*(2-d)))*(1+.041*l+.028*q+.028*edge*h+.024*edge*micro);
      v[m].front=float(z+ht);v[m].back=float(z-ht);
      if(!cfg.core||a<=0||ht<=.008){
        v[m].top=float(z+min(-.004,3*a));v[m].bottom=float(z-min(-.004,3*a));
        continue;
      }
      double e=min(a/cfg.reach,1);
      double depth=cfg.core*sqrt(e*(2-e))*(.962+cfg.folds*(.088*r+.049*l+.046*q+.025*h+.013*micro));
      double offset=(.071*noise(u,w,1.27)+.048*l+.018*q+.008*h)*cfg.folds;
      double span=ht*.935,mid=z+max(-span*.31,min(span*.31,offset));
      v[m].top=float(min(z+span,mid+depth));
      v[m].bottom=float(max(z-span,mid-depth));
    }
  }
};

// Close the front and back sheets on one shared contour. Each grid edge
// has exactly one interior endpoint and one of eight local directions.
struct Mesh {
  const Surface &s;
  const float *dist;
  const Interval *grid;
  int layer;
  uint *ids,*edge,*indices;
  Vertex *vertices;
  int count=0,total=0;
  bool inside(int i)const{return dist[i]>0;}
  const float *band(int i)const{
    return reinterpret_cast<const float*>(grid+i)+layer;
  }
  int add(double x,double y,double z){
    require(count<2*s.size+64*s.n);
    vertices[count]={{float(x),float(y),float(z)},{0,0,0}};
    return count++;
  }
  uint rim(int a,int b){
    const int n=s.n,u=(b%n)-(a%n),v=(b/n)-(a/n);
    const int dir=3*v+u+4;
    uint &saved=edge[a*8+dir-(dir>4)];
    if(saved)return saved-1;
    const double t=min(.9995,double(dist[a])/(double(dist[a])-dist[b]));
    double x=s.step*((a%n)*(1-t)+(b%n)*t)-s.cfg.extent;
    double y=s.cfg.extent-s.step*((a/n)*(1-t)+(b/n)*t);
    const float *i=band(a),*j=band(b);
    double z=.5*((double(i[0])+i[1])*(1-t)+(double(j[0])+j[1])*t);
    saved=1+add(x,y,z);
    return saved-1;
  }
  void face(uint a,uint b,uint c){
    require(total+3<=16*s.size);
    indices[total++]=a;indices[total++]=b;indices[total++]=c;
  }
  void one(int a,int b,int c){
    uint i=ids[a],j=rim(a,b),k=rim(a,c);
    face(i,j,k);face(i+1,k,j);
  }
  void two(int a,int b,int c){
    uint i=ids[a],j=ids[b],p=rim(b,c),q=rim(a,c);
    face(i,j,p);face(i,p,q);face(i+1,p,j+1);face(i+1,q,p);
  }
  void triangle(int a,int b,int c){
    switch(int(inside(a))+2*inside(b)+4*inside(c)){
      case 1:one(a,b,c);break;
      case 2:one(b,c,a);break;
      case 4:one(c,a,b);break;
      case 3:two(a,b,c);break;
      case 6:two(b,c,a);break;
      case 5:two(c,a,b);break;
      case 7:face(ids[a],ids[b],ids[c]);face(ids[a]+1,ids[c]+1,ids[b]+1);break;
    }
  }
  byte *generate(uint *header){
    const int n=s.n;
    for(int i=0;i<s.size*8;i++)edge[i]=0;
    for(int i=0;i<s.size;i++)if(inside(i)){
      const double x=(i%n)*s.step-s.cfg.extent,y=s.cfg.extent-(i/n)*s.step;
      ids[i]=add(x,y,band(i)[0]);
      add(x,y,band(i)[1]);
    }
    for(int y=0;y<n-1;y++)for(int x=0;x<n-1;x++){
      const int i=y*n+x;
      if((x^y)&1){triangle(i,i+n,i+1);triangle(i+1,i+n,i+n+1);}
      else{triangle(i,i+n,i+n+1);triangle(i,i+n+1,i+1);}
    }
    auto faces=reinterpret_cast<uint*>(vertices+count);
    for(int i=0;i<total;i+=3){
      const V &a=vertices[indices[i]].p,&b=vertices[indices[i+1]].p,&c=vertices[indices[i+2]].p;
      const double x=double(b.x)-a.x,y=double(b.y)-a.y,z=double(b.z)-a.z;
      const double dx=double(c.x)-a.x,dy=double(c.y)-a.y,dz=double(c.z)-a.z;
      const double nx=y*dz-z*dy,ny=z*dx-x*dz,nz=x*dy-y*dx;
      for(int k=i;k<i+3;k++){
        faces[k]=indices[k];
        V &p=vertices[indices[k]].n;
        p.x=float(p.x+nx);p.y=float(p.y+ny);p.z=float(p.z+nz);
      }
    }
    for(int i=0;i<count;i++){
      V &p=vertices[i].n;
      const double t=sqrt(sq(p.x)+sq(p.y)+sq(p.z)),inv=t?1/t:1;
      p={float(p.x*inv),float(p.y*inv),float(p.z*inv)};
    }
    header[0]=count;header[1]=total;
    return reinterpret_cast<byte*>(faces+total);
  }
};

struct Sphere{double x,y,z,r;};
struct Distribution {
  const Surface &s;
  const Interval *grid;
  Sphere *prior;
  Particle *balls;
  int total=0;
  bool fits(double x,double y,double z,double r){
    // Two offset rings and the centre probe the interval field.
    constexpr double side=.7071067811865476;
    constexpr double dx[9]={0,side,0,-side,-1,-side,0,side,1};
    constexpr double dy[9]={0,side,1,side,0,-side,-1,-side,0};
    const double scale=(s.n-1)/(2*s.cfg.extent);
    for(int i=0;i<9;i++){
      double span=r*(i%2?.69:.97);
      int a=floor((x+span*dx[i]+s.cfg.extent)*scale+.5);
      int b=floor((s.cfg.extent-y-span*dy[i])*scale+.5);
      if(a<0||b<0||a>=s.n||b>=s.n)return false;
      double u=r*(i?(i%2?.72:.25):1);
      const Interval &v=grid[a+s.n*b];
      if(z+u>v.front-.004||z-u<v.back+.004)return false;
      if(v.top>v.bottom&&z+u>v.bottom&&z-u<v.top)return false;
    }
    for(int i=0;i<total;i++){
      const Sphere &b=prior[i];
      double a=x-b.x,c=y-b.y;
      if(__builtin_fabs(a)>.24||__builtin_fabs(c)>.24)continue;
      if(a*a+c*c+sq(z-b.z)<sq(r+b.r))return false;
    }
    return true;
  }
  void add(double x,double y,double z,double r,int type,double tint){
    prior[total]={x,y,z,r};
    balls[total++]={{float(x),float(y),float(z)},float(r),float(type),float(tint)};
  }
  int generate(){
    const auto &c=s.cfg;
    Random gen={uint(c.seed)};
    if(c.mono){
      constexpr double positions[][3]={{-.75,-.22,.062},{-.62,-.35,.032},{-.33,.26,.055},{-.24,.29,.037}};
      for(auto &p:positions)for(int i=0;i<16;i++){
        double z=.38-i*.039;
        if(fits(p[0],p[1],z,p[2])){add(p[0],p[1],z,p[2],4,1);break;}
      }
    }
    for(int i=0;i<c.count*41&&total<c.count;i++){
      double x=2*gen.next()-1,y=2*gen.next()-1,z=1.7*gen.next()-.85;
      if(c.platelet&&x*x+y*y>.67)continue;
      double r=c.small+(c.large-c.small)*gen.next();
      if(!fits(x,y,z,r))continue;
      int type=gen.next()<(c.heavy?.42:.216)?3:2;
      add(x,y,z,r,type,.85+gen.next()*.28);
    }
    return total;
  }
};
} // namespace build

extern "C" usize geometryBytes(int n,int count){
  build::require((n==65||n==193)&&count>=0&&count<=1200);
  const int size=n*n;
  return 40+sizeof(Interval)*size+count*sizeof(Particle)+
    2*(sizeof(Vertex)*(2*size+64*n)+16*size*sizeof(uint));
}
extern "C" usize workBytes(int n){
  build::require(n==65||n==193);
  const int size=n*n;
  return (2*size+int(build::max(65536,25*size)))*4;
}
extern "C" usize assemble(usize cfg,usize dst,int provided){
  using namespace build;
  const Config &c=*reinterpret_cast<const Config*>(cfg);
  Surface s(c);
  const int n=s.n,size=s.size;
  const int capacity=geometryBytes(n,int(c.count));
  require(c.outer>0&&c.outer<=1024&&c.inner>=0&&c.inner<=1024);
  require(c.count>=4||!c.mono);
  require(provided<=c.count);
  const Point *outer=reinterpret_cast<const Point*>(&c+1),*inner=outer+int(c.outer);
  auto header=reinterpret_cast<uint*>(dst);
  header[0]=n;
  for(int i=0;i<4;i++)header[i+1]=uint(c.colors[i]);
  auto g=reinterpret_cast<Interval*>(header+10);
  Particle *balls=reinterpret_cast<Particle*>(g+size);
  auto hull=reinterpret_cast<float*>(dst+capacity);
  float *nuc=hull+size,*scratch=nuc+size;
  byte *flags=reinterpret_cast<byte*>(scratch+size);
  s.distances(outer,int(c.outer),hull,flags,scratch);
  s.distances(inner,int(c.inner),nuc,flags,scratch);
  s.table=scratch;
  s.relief(g,hull,nuc);
  if(provided>=0)header[5]=provided;
  else{
    // Align the temporary double-precision centres for either mesh.
    auto *raw=reinterpret_cast<Sphere*>((usize(scratch)+7)&~usize(7));
    Distribution particles{s,g,raw,balls};
    header[5]=particles.generate();
  }
  auto id=reinterpret_cast<uint*>(scratch);
  auto edge=id+size;
  auto indices=edge+size*8;
  Mesh shell{s,hull,g,0,id,edge,indices,reinterpret_cast<Vertex*>(balls+header[5])};
  byte *next=shell.generate(header+6);
  header[8]=header[9]=0;
  if(c.core){
    Mesh core{s,nuc,g,2,id,edge,indices,reinterpret_cast<Vertex*>(next)};
    next=core.generate(header+8);
  }
  require(usize(next)<=dst+capacity);
  return usize(next);
}
