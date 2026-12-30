// The monument faces west along the avenue. Local +Z points toward town.
export const site={x:356,z:240,scale:1.28,yaw:-Math.PI/2};
export const gateX=site.x-49.85*site.scale;
export const siteBounds={minZ:site.z-76,maxZ:site.z+76,maxX:424};
export function inGardens(p){
  return p.x>=site.x-55.2*site.scale && p.x<=site.x+23.5*site.scale &&
    Math.abs(p.z-site.z)<40*site.scale;
}
