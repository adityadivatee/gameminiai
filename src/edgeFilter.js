import { Vector2 } from 'three';

// Work on display-referred colour. Follow the local edge tangent rather
// than blurring across the silhouette. Fixed sampling cost on long edges.
export const edgeFilter = {
  uniforms: { tDiffuse: {value:null}, resolution: {value:new Vector2()} },
  vertexShader: `
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 resolution;
    varying vec2 vUv;
    float brightness(vec3 c){return dot(c,vec3(.299,.587,.114));}
    vec3 sampleAt(vec2 p){return textureLod(tDiffuse,p,0.).rgb;}
    void main(){
      vec3 c=sampleAt(vUv);
      vec2 h=resolution*.65;
      float a=brightness(sampleAt(vUv-h));
      float b=brightness(sampleAt(vUv+vec2(h.x,-h.y)));
      float d=brightness(sampleAt(vUv+vec2(-h.x,h.y)));
      float e=brightness(sampleAt(vUv+h));
      float l=brightness(c);
      float lo=min(l,min(min(a,b),min(d,e)));
      float hi=max(l,max(max(a,b),max(d,e)));
      float contrast=hi-lo;
      if(contrast>max(.035,.10*hi)){
        vec2 tangent=vec2(a+b-d-e,b+e-a-d);
        vec2 stepUV=resolution*tangent/max(.04,max(abs(tangent.x),abs(tangent.y)));
        vec3 inner=.5*(sampleAt(vUv-.45*stepUV)+sampleAt(vUv+.45*stepUV));
        vec3 outer=.5*inner+.25*(sampleAt(vUv-1.35*stepUV)+sampleAt(vUv+1.35*stepUV));
        float value=brightness(outer);
        vec3 filtered=(value<lo || value>hi) ? inner : outer;
        c=mix(c,filtered,.78*smoothstep(.035,.16,contrast));
      }
      gl_FragColor=vec4(c,1.);
    }`
};
