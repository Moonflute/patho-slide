// Display-only level surface of the strongest enabled fluorescence channel.
// A smoothed response field avoids faceted staircase artifacts. The hit test
// samples this field only. It never changes the stored observation pixels.
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V norm(V a){return a*(1.f/__builtin_sqrtf(dot(a,a)+.000001f));}
static inline int sampleRow(int i,int l,int r){
  return strength(i+l)+4*strength(i)+strength(i+r);
}
static void prepareSurface(){
  for(int j=0;j<d*h;j++){
    int y=j%h,up=y?-w:0,down=y+1<h?w:0;
    for(int x=0;x<w;x++){
      int l=x?-1:0,r=x+1<w?1:0,i=j*w+x;
      material[i]=(sampleRow(i+up,l,r)+4*sampleRow(i,l,r)+sampleRow(i+down,l,r)+18)/36;
    }
  }
  for(int z=0;z<d;z++){
    int last=z?-wh:0,next=z+1<d?wh:0;
    for(int i=z*wh;i<(z+1)*wh;i++){
      U smooth=((material[i+last]&255)+(material[i+next]&255)+2*material[i]+2)>>2;
      material[i]|=smooth<<24;
    }
  }
}
static inline float density(V p){
  return trilinear(material,p,0,w-1,0,h-1,0,d-1)>>24;
}
static inline float shadeAt(V p,float threshold){
  if(p.x<0||p.x>w-1||p.y<0||p.y>h-1||p.z<0||p.z>d-1)return 0;
  return clamp((float(material[nearest(p)]>>24)-threshold+12.f)/35.f,1.f);
}
static inline U shaded(V p,V ray,V u,V v,float threshold,int mono,int axis,int from,int to,bool face){
  V stretch{1,1,1.f/aspect};
  V x{1.22f,0,0},y{0,1.22f,0},z{0,0,1.22f/aspect};
  V gradient{density(p-x)-density(p+x),density(p-y)-density(p+y),density(p-z)-density(p+z)};
  V normal=norm(gradient);
  V eye{ray.x,ray.y,ray.z*aspect},right{u.x,u.y,u.z*aspect},down{v.x,v.y,v.z*aspect};
  float incidence=clamp(dot(normal,eye),1);
  // On a clipped face the viewer sees a planar section, never a synthetic
  // closing membrane. Use the corresponding enabled intensities as colour.
  if(face){
    normal=eye;
    if((from||to!=(axis==0?w:axis==1?h:d)-1)){
      const float sign=(axis==0?ray.x:axis==1?ray.y:ray.z)<0?-1.f:1.f;
      normal={axis==0?sign:0,axis==1?sign:0,axis==2?sign:0};
    }
    incidence=1;
  }
  V light=eye*.58f-right*.49f-down*.65f;
  V half=norm(eye+light);
  float fall=clamp(dot(light,normal),1),spec=clamp(dot(normal,half),1);
  spec*=spec;spec*=spec;spec*=spec;spec*=spec;spec*=spec;
  V outward=normal.mul(stretch),toward=light.mul(stretch);
  V start=p+outward*.91f;
  float occlusion=.21f*shadeAt(start+outward*2,threshold)+.17f*shadeAt(start+outward*5,threshold)
                 +.15f*shadeAt(start+outward*9,threshold);
  float shade=.34f*shadeAt(start+toward*2,threshold)+.24f*shadeAt(start+toward*5,threshold)
             +.22f*shadeAt(start+toward*9,threshold)+.15f*shadeAt(start+toward*15,threshold);
  float rim=(1.f-incidence)*(1.f-incidence);
  float value=face?.86f:(.36f+.24f*incidence+.52f*fall*(1.f-shade)+.19f*rim)*(1.f-occlusion);
  float gleam=face?0.f:(70.f*spec+14.f*rim)*(1.f-shade);
  U pixel=trilinear(intensity,face?p:p-outward*.7f,0,w-1,0,h-1,0,d-1);
  U hue=mono?grey(pixel>>24):palette(pixel&255,(pixel>>8)&255,(pixel>>16)&255);
  V c{float(hue&255),float((hue>>8)&255),float((hue>>16)&255)};
  float factor=value*(182.f/high(1.f,biggest(c))+.29f);
  return rgb(c.x*factor+gleam,c.y*factor+gleam,c.z*factor+gleam);
}
