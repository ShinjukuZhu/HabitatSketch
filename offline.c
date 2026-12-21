#include <OpenGL/OpenGL.h>
#include <stdio.h>
// Retry only if this process cannot access a window server.
static CGLError choose(const CGLPixelFormatAttribute *a,CGLPixelFormatObj *p,GLint *n){
    CGLError err=CGLChoosePixelFormat(a,p,n);
    if(err!=10017)return err;
    CGLPixelFormatAttribute attrs[]={kCGLPFAOpenGLProfile,kCGLOGLPVersion_3_2_Core,kCGLPFAAllowOfflineRenderers,0};
    fprintf(stderr,"Retrying CGL with offline renderers\n");
    return CGLChoosePixelFormat(attrs,p,n);
}
__attribute__((used,section("__DATA,__interpose"))) static const struct {const void *replacement,*original;} fallback={choose,CGLChoosePixelFormat};
