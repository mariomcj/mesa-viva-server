import{r as e}from"./rolldown-runtime-BLXQ4ufn.js";import{Vt as t,zt as n}from"./index-CZaBaTzb.js";import{A as r,B as i,D as a,E as o,I as s,L as c,N as l,O as u,P as d,R as f,S as ee,T as p,V as m,_ as te,a as h,c as g,g as ne,h as _,i as re,j as ie,k as ae,l as oe,m as v,o as y,t as se,v as b,w as x,x as ce,y as S,z as C}from"./common-DJqedgqL.js";import{t as w}from"./RoundedBox-FTYacNE8.js";var T=v>=125?`uv1`:`uv2`,E=new S,D=new C,O=class extends p{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type=`LineSegmentsGeometry`,this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute(`position`,new x([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute(`uv`,new x([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(e){let t=this.attributes.instanceStart,n=this.attributes.instanceEnd;return t!==void 0&&(t.applyMatrix4(e),n.applyMatrix4(e),t.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let n=new o(t,6,1);return this.setAttribute(`instanceStart`,new a(n,3,0)),this.setAttribute(`instanceEnd`,new a(n,3,3)),this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e,t=3){let n;e instanceof Float32Array?n=e:Array.isArray(e)&&(n=new Float32Array(e));let r=new o(n,t*2,1);return this.setAttribute(`instanceColorStart`,new a(r,t,0)),this.setAttribute(`instanceColorEnd`,new a(r,t,t)),this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new m(e.geometry)),this}fromLineSegments(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new S);let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;e!==void 0&&t!==void 0&&(this.boundingBox.setFromBufferAttribute(e),E.setFromBufferAttribute(t),this.boundingBox.union(E))}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new s),this.boundingBox===null&&this.computeBoundingBox();let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;if(e!==void 0&&t!==void 0){let n=this.boundingSphere.center;this.boundingBox.getCenter(n);let r=0;for(let i=0,a=e.count;i<a;i++)D.fromBufferAttribute(e,i),r=Math.max(r,n.distanceToSquared(D)),D.fromBufferAttribute(t,i),r=Math.max(r,n.distanceToSquared(D));this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&console.error(`THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.`,this)}}toJSON(){}applyMatrix(e){return console.warn(`THREE.LineSegmentsGeometry: applyMatrix() has been renamed to applyMatrix4().`),this.applyMatrix4(e)}},k=class extends O{constructor(){super(),this.isLineGeometry=!0,this.type=`LineGeometry`}setPositions(e){let t=e.length-3,n=new Float32Array(2*t);for(let r=0;r<t;r+=3)n[2*r]=e[r],n[2*r+1]=e[r+1],n[2*r+2]=e[r+2],n[2*r+3]=e[r+3],n[2*r+4]=e[r+4],n[2*r+5]=e[r+5];return super.setPositions(n),this}setColors(e,t=3){let n=e.length-t,r=new Float32Array(2*n);if(t===3)for(let i=0;i<n;i+=t)r[2*i]=e[i],r[2*i+1]=e[i+1],r[2*i+2]=e[i+2],r[2*i+3]=e[i+3],r[2*i+4]=e[i+4],r[2*i+5]=e[i+5];else for(let i=0;i<n;i+=t)r[2*i]=e[i],r[2*i+1]=e[i+1],r[2*i+2]=e[i+2],r[2*i+3]=e[i+3],r[2*i+4]=e[i+4],r[2*i+5]=e[i+5],r[2*i+6]=e[i+6],r[2*i+7]=e[i+7];return super.setColors(r,t),this}fromLine(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}},A=class extends d{constructor(e){super({type:`LineMaterial`,uniforms:c.clone(c.merge([b.common,b.fog,{worldUnits:{value:1},linewidth:{value:1},resolution:{value:new f(1,1)},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}}])),vertexShader:`
				#include <common>
				#include <fog_pars_vertex>
				#include <logdepthbuf_pars_vertex>
				#include <clipping_planes_pars_vertex>

				uniform float linewidth;
				uniform vec2 resolution;

				attribute vec3 instanceStart;
				attribute vec3 instanceEnd;

				#ifdef USE_COLOR
					#ifdef USE_LINE_COLOR_ALPHA
						varying vec4 vLineColor;
						attribute vec4 instanceColorStart;
						attribute vec4 instanceColorEnd;
					#else
						varying vec3 vLineColor;
						attribute vec3 instanceColorStart;
						attribute vec3 instanceColorEnd;
					#endif
				#endif

				#ifdef WORLD_UNITS

					varying vec4 worldPos;
					varying vec3 worldStart;
					varying vec3 worldEnd;

					#ifdef USE_DASH

						varying vec2 vUv;

					#endif

				#else

					varying vec2 vUv;

				#endif

				#ifdef USE_DASH

					uniform float dashScale;
					attribute float instanceDistanceStart;
					attribute float instanceDistanceEnd;
					varying float vLineDistance;

				#endif

				void trimSegment( const in vec4 start, inout vec4 end ) {

					// trim end segment so it terminates between the camera plane and the near plane

					// conservative estimate of the near plane
					float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column
					float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column
					float nearEstimate = - 0.5 * b / a;

					float alpha = ( nearEstimate - start.z ) / ( end.z - start.z );

					end.xyz = mix( start.xyz, end.xyz, alpha );

				}

				void main() {

					#ifdef USE_COLOR

						vLineColor = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

					#endif

					#ifdef USE_DASH

						vLineDistance = ( position.y < 0.5 ) ? dashScale * instanceDistanceStart : dashScale * instanceDistanceEnd;
						vUv = uv;

					#endif

					float aspect = resolution.x / resolution.y;

					// camera space
					vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );
					vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );

					#ifdef WORLD_UNITS

						worldStart = start.xyz;
						worldEnd = end.xyz;

					#else

						vUv = uv;

					#endif

					// special case for perspective projection, and segments that terminate either in, or behind, the camera plane
					// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space
					// but we need to perform ndc-space calculations in the shader, so we must address this issue directly
					// perhaps there is a more elegant solution -- WestLangley

					bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column

					if ( perspective ) {

						if ( start.z < 0.0 && end.z >= 0.0 ) {

							trimSegment( start, end );

						} else if ( end.z < 0.0 && start.z >= 0.0 ) {

							trimSegment( end, start );

						}

					}

					// clip space
					vec4 clipStart = projectionMatrix * start;
					vec4 clipEnd = projectionMatrix * end;

					// ndc space
					vec3 ndcStart = clipStart.xyz / clipStart.w;
					vec3 ndcEnd = clipEnd.xyz / clipEnd.w;

					// direction
					vec2 dir = ndcEnd.xy - ndcStart.xy;

					// account for clip-space aspect ratio
					dir.x *= aspect;
					dir = normalize( dir );

					#ifdef WORLD_UNITS

						// get the offset direction as perpendicular to the view vector
						vec3 worldDir = normalize( end.xyz - start.xyz );
						vec3 offset;
						if ( position.y < 0.5 ) {

							offset = normalize( cross( start.xyz, worldDir ) );

						} else {

							offset = normalize( cross( end.xyz, worldDir ) );

						}

						// sign flip
						if ( position.x < 0.0 ) offset *= - 1.0;

						float forwardOffset = dot( worldDir, vec3( 0.0, 0.0, 1.0 ) );

						// don't extend the line if we're rendering dashes because we
						// won't be rendering the endcaps
						#ifndef USE_DASH

							// extend the line bounds to encompass  endcaps
							start.xyz += - worldDir * linewidth * 0.5;
							end.xyz += worldDir * linewidth * 0.5;

							// shift the position of the quad so it hugs the forward edge of the line
							offset.xy -= dir * forwardOffset;
							offset.z += 0.5;

						#endif

						// endcaps
						if ( position.y > 1.0 || position.y < 0.0 ) {

							offset.xy += dir * 2.0 * forwardOffset;

						}

						// adjust for linewidth
						offset *= linewidth * 0.5;

						// set the world position
						worldPos = ( position.y < 0.5 ) ? start : end;
						worldPos.xyz += offset;

						// project the worldpos
						vec4 clip = projectionMatrix * worldPos;

						// shift the depth of the projected points so the line
						// segments overlap neatly
						vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;
						clip.z = clipPose.z * clip.w;

					#else

						vec2 offset = vec2( dir.y, - dir.x );
						// undo aspect ratio adjustment
						dir.x /= aspect;
						offset.x /= aspect;

						// sign flip
						if ( position.x < 0.0 ) offset *= - 1.0;

						// endcaps
						if ( position.y < 0.0 ) {

							offset += - dir;

						} else if ( position.y > 1.0 ) {

							offset += dir;

						}

						// adjust for linewidth
						offset *= linewidth;

						// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...
						offset /= resolution.y;

						// select end
						vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;

						// back to clip space
						offset *= clip.w;

						clip.xy += offset;

					#endif

					gl_Position = clip;

					vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation

					#include <logdepthbuf_vertex>
					#include <clipping_planes_vertex>
					#include <fog_vertex>

				}
			`,fragmentShader:`
				uniform vec3 diffuse;
				uniform float opacity;
				uniform float linewidth;

				#ifdef USE_DASH

					uniform float dashOffset;
					uniform float dashSize;
					uniform float gapSize;

				#endif

				varying float vLineDistance;

				#ifdef WORLD_UNITS

					varying vec4 worldPos;
					varying vec3 worldStart;
					varying vec3 worldEnd;

					#ifdef USE_DASH

						varying vec2 vUv;

					#endif

				#else

					varying vec2 vUv;

				#endif

				#include <common>
				#include <fog_pars_fragment>
				#include <logdepthbuf_pars_fragment>
				#include <clipping_planes_pars_fragment>

				#ifdef USE_COLOR
					#ifdef USE_LINE_COLOR_ALPHA
						varying vec4 vLineColor;
					#else
						varying vec3 vLineColor;
					#endif
				#endif

				vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {

					float mua;
					float mub;

					vec3 p13 = p1 - p3;
					vec3 p43 = p4 - p3;

					vec3 p21 = p2 - p1;

					float d1343 = dot( p13, p43 );
					float d4321 = dot( p43, p21 );
					float d1321 = dot( p13, p21 );
					float d4343 = dot( p43, p43 );
					float d2121 = dot( p21, p21 );

					float denom = d2121 * d4343 - d4321 * d4321;

					float numer = d1343 * d4321 - d1321 * d4343;

					mua = numer / denom;
					mua = clamp( mua, 0.0, 1.0 );
					mub = ( d1343 + d4321 * ( mua ) ) / d4343;
					mub = clamp( mub, 0.0, 1.0 );

					return vec2( mua, mub );

				}

				void main() {

					#include <clipping_planes_fragment>

					#ifdef USE_DASH

						if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps

						if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX

					#endif

					float alpha = opacity;

					#ifdef WORLD_UNITS

						// Find the closest points on the view ray and the line segment
						vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;
						vec3 lineDir = worldEnd - worldStart;
						vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );

						vec3 p1 = worldStart + lineDir * params.x;
						vec3 p2 = rayEnd * params.y;
						vec3 delta = p1 - p2;
						float len = length( delta );
						float norm = len / linewidth;

						#ifndef USE_DASH

							#ifdef USE_ALPHA_TO_COVERAGE

								float dnorm = fwidth( norm );
								alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );

							#else

								if ( norm > 0.5 ) {

									discard;

								}

							#endif

						#endif

					#else

						#ifdef USE_ALPHA_TO_COVERAGE

							// artifacts appear on some hardware if a derivative is taken within a conditional
							float a = vUv.x;
							float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
							float len2 = a * a + b * b;
							float dlen = fwidth( len2 );

							if ( abs( vUv.y ) > 1.0 ) {

								alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );

							}

						#else

							if ( abs( vUv.y ) > 1.0 ) {

								float a = vUv.x;
								float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
								float len2 = a * a + b * b;

								if ( len2 > 1.0 ) discard;

							}

						#endif

					#endif

					vec4 diffuseColor = vec4( diffuse, alpha );
					#ifdef USE_COLOR
						#ifdef USE_LINE_COLOR_ALPHA
							diffuseColor *= vLineColor;
						#else
							diffuseColor.rgb *= vLineColor;
						#endif
					#endif

					#include <logdepthbuf_fragment>

					gl_FragColor = diffuseColor;

					#include <tonemapping_fragment>
					#include <${v>=154?`colorspace_fragment`:`encodings_fragment`}>
					#include <fog_fragment>
					#include <premultiplied_alpha_fragment>

				}
			`,clipping:!0}),this.isLineMaterial=!0,this.onBeforeCompile=function(){this.transparent?this.defines.USE_LINE_COLOR_ALPHA=`1`:delete this.defines.USE_LINE_COLOR_ALPHA},Object.defineProperties(this,{color:{enumerable:!0,get:function(){return this.uniforms.diffuse.value},set:function(e){this.uniforms.diffuse.value=e}},worldUnits:{enumerable:!0,get:function(){return`WORLD_UNITS`in this.defines},set:function(e){e===!0?this.defines.WORLD_UNITS=``:delete this.defines.WORLD_UNITS}},linewidth:{enumerable:!0,get:function(){return this.uniforms.linewidth.value},set:function(e){this.uniforms.linewidth.value=e}},dashed:{enumerable:!0,get:function(){return`USE_DASH`in this.defines},set(e){!!e!=`USE_DASH`in this.defines&&(this.needsUpdate=!0),e===!0?this.defines.USE_DASH=``:delete this.defines.USE_DASH}},dashScale:{enumerable:!0,get:function(){return this.uniforms.dashScale.value},set:function(e){this.uniforms.dashScale.value=e}},dashSize:{enumerable:!0,get:function(){return this.uniforms.dashSize.value},set:function(e){this.uniforms.dashSize.value=e}},dashOffset:{enumerable:!0,get:function(){return this.uniforms.dashOffset.value},set:function(e){this.uniforms.dashOffset.value=e}},gapSize:{enumerable:!0,get:function(){return this.uniforms.gapSize.value},set:function(e){this.uniforms.gapSize.value=e}},opacity:{enumerable:!0,get:function(){return this.uniforms.opacity.value},set:function(e){this.uniforms.opacity.value=e}},resolution:{enumerable:!0,get:function(){return this.uniforms.resolution.value},set:function(e){this.uniforms.resolution.value.copy(e)}},alphaToCoverage:{enumerable:!0,get:function(){return`USE_ALPHA_TO_COVERAGE`in this.defines},set:function(e){!!e!=`USE_ALPHA_TO_COVERAGE`in this.defines&&(this.needsUpdate=!0),e===!0?(this.defines.USE_ALPHA_TO_COVERAGE=``,this.extensions.derivatives=!0):(delete this.defines.USE_ALPHA_TO_COVERAGE,this.extensions.derivatives=!1)}}}),this.setValues(e)}},j=new i,M=new C,N=new C,P=new i,F=new i,I=new i,L=new C,R=new r,z=new u,B=new C,V=new S,H=new s,U=new i,W,G;function K(e,t,n){return U.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),U.multiplyScalar(1/U.w),U.x=G/n.width,U.y=G/n.height,U.applyMatrix4(e.projectionMatrixInverse),U.multiplyScalar(1/U.w),Math.abs(Math.max(U.x,U.y))}function le(e,t){let n=e.matrixWorld,r=e.geometry,i=r.attributes.instanceStart,a=r.attributes.instanceEnd,o=Math.min(r.instanceCount,i.count);for(let r=0,s=o;r<s;r++){z.start.fromBufferAttribute(i,r),z.end.fromBufferAttribute(a,r),z.applyMatrix4(n);let o=new C,s=new C;W.distanceSqToSegment(z.start,z.end,s,o),s.distanceTo(o)<G*.5&&t.push({point:s,pointOnLine:o,distance:W.origin.distanceTo(s),object:e,face:null,faceIndex:r,uv:null,[T]:null})}}function ue(e,t,n){let r=t.projectionMatrix,i=e.material.resolution,a=e.matrixWorld,o=e.geometry,s=o.attributes.instanceStart,c=o.attributes.instanceEnd,l=Math.min(o.instanceCount,s.count),u=-t.near;W.at(1,I),I.w=1,I.applyMatrix4(t.matrixWorldInverse),I.applyMatrix4(r),I.multiplyScalar(1/I.w),I.x*=i.x/2,I.y*=i.y/2,I.z=0,L.copy(I),R.multiplyMatrices(t.matrixWorldInverse,a);for(let t=0,o=l;t<o;t++){if(P.fromBufferAttribute(s,t),F.fromBufferAttribute(c,t),P.w=1,F.w=1,P.applyMatrix4(R),F.applyMatrix4(R),P.z>u&&F.z>u)continue;if(P.z>u){let e=P.z-F.z,t=(P.z-u)/e;P.lerp(F,t)}else if(F.z>u){let e=F.z-P.z,t=(F.z-u)/e;F.lerp(P,t)}P.applyMatrix4(r),F.applyMatrix4(r),P.multiplyScalar(1/P.w),F.multiplyScalar(1/F.w),P.x*=i.x/2,P.y*=i.y/2,F.x*=i.x/2,F.y*=i.y/2,z.start.copy(P),z.start.z=0,z.end.copy(F),z.end.z=0;let o=z.closestPointToPointParameter(L,!0);z.at(o,B);let l=ae.lerp(P.z,F.z,o),d=l>=-1&&l<=1,f=L.distanceTo(B)<G*.5;if(d&&f){z.start.fromBufferAttribute(s,t),z.end.fromBufferAttribute(c,t),z.start.applyMatrix4(a),z.end.applyMatrix4(a);let r=new C,i=new C;W.distanceSqToSegment(z.start,z.end,i,r),n.push({point:i,pointOnLine:r,distance:W.origin.distanceTo(i),object:e,face:null,faceIndex:t,uv:null,[T]:null})}}}var q=class extends ie{constructor(e=new O,t=new A({color:Math.random()*0xffffff})){super(e,t),this.isLineSegments2=!0,this.type=`LineSegments2`}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,n=e.attributes.instanceEnd,r=new Float32Array(2*t.count);for(let e=0,i=0,a=t.count;e<a;e++,i+=2)M.fromBufferAttribute(t,e),N.fromBufferAttribute(n,e),r[i]=i===0?0:r[i-1],r[i+1]=r[i]+M.distanceTo(N);let i=new o(r,2,1);return e.setAttribute(`instanceDistanceStart`,new a(i,1,0)),e.setAttribute(`instanceDistanceEnd`,new a(i,1,1)),this}raycast(e,t){let n=this.material.worldUnits,r=e.camera;r===null&&!n&&console.error(`LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.`);let i=e.params.Line2===void 0?0:e.params.Line2.threshold||0;W=e.ray;let a=this.matrixWorld,o=this.geometry,s=this.material;G=s.linewidth+i,o.boundingSphere===null&&o.computeBoundingSphere(),H.copy(o.boundingSphere).applyMatrix4(a);let c;if(c=n?G*.5:K(r,Math.max(r.near,H.distanceToPoint(W.origin)),s.resolution),H.radius+=c,W.intersectsSphere(H)===!1)return;o.boundingBox===null&&o.computeBoundingBox(),V.copy(o.boundingBox).applyMatrix4(a);let l;l=n?G*.5:K(r,Math.max(r.near,V.distanceToPoint(W.origin)),s.resolution),V.expandByScalar(l),W.intersectsBox(V)!==!1&&(n?le(this,t):ue(this,r,t))}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(j),this.material.uniforms.resolution.value.set(j.z,j.w))}},de=class extends q{constructor(e=new k,t=new A({color:Math.random()*0xffffff})){super(e,t),this.isLine2=!0,this.type=`Line2`}},J=e(t()),Y=J.forwardRef(function({points:e,color:t=0xffffff,vertexColors:n,linewidth:r,lineWidth:a,segments:o,dashed:s,...c},l){var u;let d=te(e=>e.size),p=J.useMemo(()=>o?new q:new de,[o]),[m]=J.useState(()=>new A),h=(n==null||(u=n[0])==null?void 0:u.length)===4?4:3,g=J.useMemo(()=>{let r=o?new O:new k,a=e.map(e=>{let t=Array.isArray(e);return e instanceof C||e instanceof i?[e.x,e.y,e.z]:e instanceof f?[e.x,e.y,0]:t&&e.length===3?[e[0],e[1],e[2]]:t&&e.length===2?[e[0],e[1],0]:e});if(r.setPositions(a.flat()),n){t=0xffffff;let e=n.map(e=>e instanceof ee?e.toArray():e);r.setColors(e.flat(),h)}return r},[e,o,n,h]);return J.useLayoutEffect(()=>{p.computeLineDistances()},[e,p]),J.useLayoutEffect(()=>{s?m.defines.USE_DASH=``:delete m.defines.USE_DASH,m.needsUpdate=!0},[s,m]),J.useEffect(()=>()=>{g.dispose(),m.dispose()},[g]),J.createElement(`primitive`,_({object:p,ref:l},c),J.createElement(`primitive`,{object:g,attach:`geometry`}),J.createElement(`primitive`,_({object:m,attach:`material`,color:t,vertexColors:!!n,resolution:[d.width,d.height],linewidth:r??a??1,dashed:s,transparent:h===4},c)))}),X=n(),fe=[0,.15,-.9],Z=[{name:`Lyra`,color:`#FF6A1A`},{name:`Bram`,color:`#E8B04A`},{name:`Kael`,color:`#5B8CFF`},{name:`Nix`,color:`#b07cff`}];function Q(e,t,n){let r=document.createElement(`canvas`);r.width=e,r.height=t,n(r.getContext(`2d`));let i=new ce(r);return i.colorSpace=l,i.anisotropy=4,i}function $(e,t,n,r){e.fillStyle=`#17100b`,e.fillRect(0,0,t,n);let i=Math.round(t/16);for(let r=0;r<n;r+=i)for(let n=0;n<t;n+=i)e.fillStyle=`rgba(120,90,60,${.12+(n*7+r*13)%5*.025})`,e.fillRect(n+1,r+1,i-2,i-2);e.strokeStyle=`rgba(232,176,74,0.22)`,e.lineWidth=1;for(let r=0;r<=t;r+=i)e.beginPath(),e.moveTo(r,0),e.lineTo(r,n),e.stroke();for(let r=0;r<=n;r+=i)e.beginPath(),e.moveTo(0,r),e.lineTo(t,r),e.stroke();e.fillStyle=`#3a2a1e`,[[2,2,5,1],[2,2,1,4],[10,1,4,1],[13,1,1,5],[6,7,1,3]].forEach(([t,n,r,a])=>e.fillRect(t*i,n*i,r*i,a*i)),e.fillStyle=`rgba(91,140,255,0.18)`,e.beginPath(),e.arc(10.5*i,5.5*i,i*2.2,0,Math.PI*2),e.fill();let a=(t,n,r,a)=>{e.beginPath(),e.arc(t*i,n*i,i*.38,0,Math.PI*2),e.fillStyle=r,e.shadowColor=r,e.shadowBlur=i*.4,e.fill(),e.shadowBlur=0,e.fillStyle=`#0B0806`,e.font=`700 ${Math.round(i*.42)}px Cinzel, Georgia, serif`,e.textAlign=`center`,e.textBaseline=`middle`,e.fillText(a,t*i,n*i+1)};Z.forEach((e,t)=>a(4.5+t*1,6.5+t%2,e.color,e.name[0])),a(10.5,4.5,`#c0392b`,`G`),a(11.5,5.5,`#c0392b`,`G`),a(9.5,6.5,`#8e1f14`,`O`),r&&(e.fillStyle=`rgba(11,8,6,0.8)`,e.fillRect(0,0,t,i*1.1),e.fillStyle=`#E8B04A`,e.font=`700 ${Math.round(i*.55)}px Cinzel, Georgia, serif`,e.textAlign=`left`,e.textBaseline=`middle`,e.fillText(r[0],i*.4,i*.55),e.fillStyle=`#FF6A1A`,e.textAlign=`right`,e.fillText(r[1],t-i*.4,i*.55))}function pe({angle:e,radius:t,player:n,tier:r}){let i=(0,J.useMemo)(()=>Q(160,320,e=>{e.fillStyle=`#120c08`,e.fillRect(0,0,160,320),e.fillStyle=n.color,e.globalAlpha=.25,e.fillRect(0,0,160,320),e.globalAlpha=1,e.beginPath(),e.arc(80,110,44,0,Math.PI*2),e.fillStyle=n.color,e.fill(),e.fillStyle=`#0B0806`,e.font=`700 50px Cinzel, Georgia, serif`,e.textAlign=`center`,e.textBaseline=`middle`,e.fillText(n.name[0],80,113),e.fillStyle=`#F3E6D3`,e.font=`700 26px Cinzel, Georgia, serif`,e.fillText(n.name,80,190),e.fillStyle=`rgba(255,255,255,0.12)`,e.fillRect(24,226,112,12),e.fillStyle=`#4caf50`,e.fillRect(24,226,80,12)}),[n]),a=Math.cos(e)*t,o=Math.sin(e)*t;return(0,X.jsxs)(`group`,{position:[a,.9,o],"rotation-y":-e+Math.PI/2,children:[(0,X.jsx)(w,{args:[.5,1,.06],radius:.06,smoothness:r===`high`?4:2,children:(0,X.jsx)(`meshStandardMaterial`,{color:`#1a1410`,metalness:.8,roughness:.35})}),(0,X.jsxs)(`mesh`,{position:[0,0,.032],children:[(0,X.jsx)(`planeGeometry`,{args:[.44,.92]}),(0,X.jsx)(`meshBasicMaterial`,{map:i,toneMapped:!1})]}),(0,X.jsxs)(`mesh`,{position:[0,0,-.032],"rotation-y":Math.PI,children:[(0,X.jsx)(`planeGeometry`,{args:[.44,.92]}),(0,X.jsx)(`meshBasicMaterial`,{map:i,toneMapped:!1})]})]})}function me({tier:e,round:t,turn:n}){let r=(0,J.useRef)(null),i=(0,J.useRef)(null),a=(0,J.useRef)([]),o=new C(0,.25,0),s=(0,J.useMemo)(()=>Q(1024,1024,e=>{$(e,1024,1024);let t=e.createRadialGradient(512,512,380,512,512,512);t.addColorStop(0,`rgba(11,8,6,0)`),t.addColorStop(1,`rgba(11,8,6,0.95)`),e.fillStyle=t,e.fillRect(0,0,1024,1024)}),[]),c=(0,J.useMemo)(()=>Q(1024,576,e=>$(e,1024,576,[t,n])),[t,n]);return ne(({clock:e},t)=>{let n=e.elapsedTime;r.current&&(r.current.rotation.y+=t*.18),a.current.forEach(e=>{let n=e?.material;n&&(n.dashOffset-=t*.8)}),i.current?.children.forEach((e,t)=>{let r=(n*.5+t*.25)%1,i=t/Z.length*Math.PI*2;e.position.set(Math.cos(i)*3*(1-r),.9+-.65*r,Math.sin(i)*3*(1-r))})}),(0,X.jsxs)(X.Fragment,{children:[(0,X.jsxs)(`group`,{position:[0,0,0],children:[(0,X.jsxs)(`mesh`,{position:[0,.05,0],children:[(0,X.jsx)(`cylinderGeometry`,{args:[2.25,2.1,.22,e===`high`?64:40]}),(0,X.jsx)(`meshStandardMaterial`,{color:`#3b2416`,roughness:.7,metalness:.15})]}),(0,X.jsxs)(`mesh`,{position:[0,.162,0],"rotation-x":-Math.PI/2,children:[(0,X.jsx)(`circleGeometry`,{args:[2.05,e===`high`?64:40]}),(0,X.jsx)(`meshStandardMaterial`,{map:s,emissiveMap:s,emissive:`#ffffff`,emissiveIntensity:.35,roughness:.85})]}),[[-1.75,.95],[1.6,-1.1]].map(([e,t],n)=>(0,X.jsxs)(`group`,{position:[e,.3,t],children:[(0,X.jsxs)(`mesh`,{children:[(0,X.jsx)(`cylinderGeometry`,{args:[.07,.08,.3,12]}),(0,X.jsx)(`meshStandardMaterial`,{color:`#e9dcc3`,roughness:.9})]}),(0,X.jsx)(h,{color:`#FFB347`,scale:.45,opacity:.95,position:[0,.24,0]}),(0,X.jsx)(h,{color:`#FF6A1A`,scale:1.6,opacity:.35,position:[0,.24,0]})]},n))]}),(0,X.jsx)(se,{position:[0,1.4,.4],intensity:16,distance:9}),(0,X.jsxs)(`group`,{ref:r,children:[Z.map((t,n)=>{let r=n/Z.length*Math.PI*2,i=[Math.cos(r)*3,.9,Math.sin(r)*3];return(0,X.jsxs)(`group`,{children:[(0,X.jsx)(pe,{angle:r,radius:3,player:t,tier:e}),(0,X.jsx)(Y,{ref:e=>{a.current[n]=e},points:[i,[o.x,o.y,o.z]],color:t.color,lineWidth:2,dashed:!0,dashSize:.18,gapSize:.12,transparent:!0,opacity:.85,toneMapped:!1})]},t.name)}),(0,X.jsx)(`group`,{ref:i,children:Z.map(e=>(0,X.jsx)(h,{color:e.color,scale:.35,opacity:1,position:[0,0,0]},e.name))})]}),(0,X.jsxs)(`group`,{position:[0,2.15,-3.6],children:[(0,X.jsx)(w,{args:[4.1,2.45,.14],radius:.06,smoothness:2,children:(0,X.jsx)(`meshStandardMaterial`,{color:`#120d0a`,metalness:.6,roughness:.4})}),(0,X.jsxs)(`mesh`,{position:[0,0,.072],children:[(0,X.jsx)(`planeGeometry`,{args:[3.92,2.2]}),(0,X.jsx)(`meshBasicMaterial`,{map:c,toneMapped:!1})]}),(0,X.jsx)(h,{color:`#5B8CFF`,scale:6.5,opacity:.22,position:[0,0,-.3]})]}),(0,X.jsx)(Y,{points:[[0,.3,0],[0,1,-1.8],[0,1.4,-3.5]],color:`#5B8CFF`,lineWidth:1.5,dashed:!0,dashSize:.1,gapSize:.1,transparent:!0,opacity:.6,toneMapped:!1})]})}function he(e){let{tier:t}=e;return(0,X.jsxs)(oe,{...e,camera:{position:[0,3.3,7.4],fov:38},children:[(0,X.jsx)(y,{target:fe}),(0,X.jsx)(`ambientLight`,{intensity:.35}),(0,X.jsx)(`pointLight`,{position:[4,3,2],color:`#5B8CFF`,intensity:10,distance:12}),(0,X.jsx)(g,{tier:t}),(0,X.jsx)(`group`,{position:[0,-1.1,0],"rotation-x":.05,children:(0,X.jsx)(me,{...e})}),(0,X.jsx)(re,{count:t===`high`?140:40,area:[10,6,8],size:20})]})}export{he as default};