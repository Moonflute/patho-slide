// Bake hemispherical visibility into the same vertex array used by the viewer.
// A two-sided software depth buffer also covers very thin sheets. An adaptive
// bias handles grazing angles. Geometry is never displaced during this step.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

struct V {float x,y,z;};
static inline float dot(V p,V q){return p.x*q.x+p.y*q.y+p.z*q.z;}
static inline V cross(V p,V q){return {p.y*q.z-p.z*q.y,p.z*q.x-p.x*q.z,p.x*q.y-p.y*q.x};}
extern "C" void visible(const V* p,const V* normal,const uint32_t* triangles,int n,int faces,float* out){
    const int w=626,rays=96;
    const float s=w/3.55f;
    std::vector<float> depth(w*w);
    std::vector<V> xyz(n);
    for(int a=0;a<rays;a++){
        float theta=2.39996323f*a,lat=(2.f*a+1)/rays-1;
        float r=sqrtf(1-lat*lat);
        V axis={cosf(theta)*r,lat,sinf(theta)*r};
        V right={-sinf(theta),0,cosf(theta)};
        V up=cross(axis,right);
        std::fill(depth.begin(),depth.end(),-5.f);
        for(int j=0;j<n;j++)xyz[j]={w*.5f+s*dot(right,p[j]),w*.5f+s*dot(up,p[j]),dot(axis,p[j])};
        for(int t=0;t<faces;t++){
            const uint32_t* id=triangles+3*t;
            V A=xyz[id[0]],B=xyz[id[1]],C=xyz[id[2]];
            float bx=B.x-A.x,by=B.y-A.y,cx=C.x-A.x,cy=C.y-A.y;
            float den=bx*cy-cx*by;
            if(fabsf(den)<1e-5f)continue;
            int x0=std::max(0,(int)ceilf(std::min(A.x,std::min(B.x,C.x))));
            int x1=std::min(w-1,(int)floorf(std::max(A.x,std::max(B.x,C.x))));
            int y0=std::max(0,(int)ceilf(std::min(A.y,std::min(B.y,C.y))));
            int y1=std::min(w-1,(int)floorf(std::max(A.y,std::max(B.y,C.y))));
            for(int y=y0;y<=y1;y++){
                float* row=depth.data()+y*w;
                for(int x=x0;x<=x1;x++){
                    float b=((x-A.x)*cy-(y-A.y)*cx)/den;
                    float c=((y-A.y)*bx-(x-A.x)*by)/den;
                    if(b<0||c<0||b+c>1.f)continue;
                    row[x]=std::max(row[x],A.z+(B.z-A.z)*b+(C.z-A.z)*c);
                }
            }
        }
        for(int j=0;j<n;j++){
            float cos=dot(axis,normal[j]);
            if(cos<=0)continue;
            int x=(int)roundf(xyz[j].x),y=(int)roundf(xyz[j].y);
            if(x<0||y<0||x>=w||y>=w)continue;
            float d=depth[x+w*y]-xyz[j].z;
            float epsilon=.58f/(s*std::max(cos,.18f));
            float blocked=std::clamp((d-epsilon)*s*.72f,0.f,1.f);
            float distance=std::clamp((d-.06f)*2.8f,0.f,1.f);
            out[j]+=cos*(1-blocked*(1-.37f*distance))*(4.f/rays);
        }
    }
}
