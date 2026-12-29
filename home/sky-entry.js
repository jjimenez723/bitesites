// The hero sky: sunrise above the clouds, and scrolling sinks you through them to the ground.
// The sun never moves. The cloud layers rise past the camera at their own speeds, so the light changes with your height:
// backlit cloud tops, then mist inside the cloud, then the lit undersides, then the ground.
// Colours for each height are in STOPS. The room to scroll is the site map and the space around it: `.js .hero` in home/index.html.
(function () {
  const canvas = document.getElementById('fx');
  if (!canvas) return;
  const hero = canvas.closest('.hero');
  const copy = hero.querySelector('.wrap');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // failIfMajorPerformanceCaveat: without a graphics chip this blocks the page for half a second, so those get the still sky.
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  const giveUp = () => { canvas.style.display = 'none'; hero.classList.add('no-sink'); };
  if (!gl) { giveUp(); return; }

  // at: how far down (0 above the clouds, 1 on the ground). Colours are RGB.
  // sky: top, middle, low, horizon. cloud: shadow, body, light. lining: strength of the lit edge. glow: sun through the cloud.
  // under: light on the cloud bases. mist: how much cloud you are inside. sun: the disc itself.
  const STOPS = [
    { at: 0, sky: [[238, 239, 237], [217, 224, 228], [235, 231, 222], [252, 232, 190]], cloud: [[146, 156, 168], [209, 213, 216], [255, 252, 246]], lining: 1.1, glow: 0.6, under: 0, mist: 0, sun: 0 },
    { at: 0.3, sky: [[229, 233, 236], [212, 219, 225], [241, 231, 209], [254, 227, 166]], cloud: [[144, 154, 166], [206, 210, 213], [254, 250, 243]], lining: 1.05, glow: 0.48, under: 0.2, mist: 0.12, sun: 0.3 },
    { at: 0.5, sky: [[206, 212, 219], [214, 217, 221], [243, 228, 199], [255, 223, 150]], cloud: [[146, 155, 166], [198, 203, 207], [234, 233, 230]], lining: 0.5, glow: 0.3, under: 0.6, mist: 0.58, sun: 0.6 },
    { at: 0.74, sky: [[190, 199, 209], [213, 215, 218], [248, 229, 188], [255, 218, 130]], cloud: [[140, 149, 161], [183, 190, 196], [221, 221, 219]], lining: 0.35, glow: 0.18, under: 1, mist: 0.06, sun: 1 },
    { at: 1, sky: [[214, 220, 227], [232, 231, 228], [252, 234, 194], [255, 220, 128]], cloud: [[156, 165, 176], [199, 205, 210], [234, 232, 225]], lining: 0.3, glow: 0.16, under: 0.85, mist: 0, sun: 1 }
  ];

  const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

  // Run once: find the top edges of the clouds in the image, so they can catch the light.
  const EDGES = `
    precision highp float;
    uniform sampler2D tex; uniform vec2 size;
    const vec2 T = vec2(1./525., 1./773.);
    float lum(vec2 u){ vec4 c = texture2D(tex, vec2(fract(u.x), clamp(u.y, 0., 1.))); return mix(.74, dot(c.rgb, vec3(.299,.587,.114)), c.a) * 255.; }
    float soft(vec2 u, float r){ float s = 0., w = 0.;
      for (int i=-2;i<=2;i++) for (int j=-2;j<=2;j++) { vec2 o = vec2(float(i),float(j)); float k = exp(-dot(o,o)*.4); s += k*lum(u+o*r*T); w += k; }
      return s/w; }
    float rise(vec2 u, float r, float d){ return soft(u+vec2(0.,d*T.y), r) - soft(u-vec2(0.,d*T.y), r); }
    void main(){
      vec2 u = gl_FragCoord.xy/size;
      float gate = clamp((rise(u,3.,6.)-4.)/13.*1.5, 0., 1.);
      gl_FragColor = vec4(clamp((rise(u,.8,1.4)-2.)/8.,0.,1.)*gate, clamp((rise(u,.45,.7)-1.5)/6.,0.,1.)*gate, 0., 1.);
    }`;
  // Run once: let that light fade down into the cloud (g) and spill up behind it (b).
  const SPILL = `
    precision highp float;
    uniform sampler2D tex; uniform vec2 size;
    const vec2 T = vec2(1./525., 1./773.);
    float rim(vec2 u){ return texture2D(tex, vec2(fract(u.x), u.y)).r; }
    void main(){
      vec2 u = gl_FragCoord.xy/size; float down = 0., up = 0.;
      for (int i=0;i<30;i++) { float f = float(i);
        down = max(down, (rim(u-vec2(-T.x,f*T.y))+rim(u-vec2(0.,f*T.y))+rim(u-vec2(T.x,f*T.y)))/3.*pow(.89,f));
        float a = 0.; for (int j=-2;j<=2;j++) a += rim(u+vec2(float(j)*3.*T.x, f*1.6*T.y));
        up = max(up, a/5.*pow(.91,f)); }
      gl_FragColor = vec4(texture2D(tex,u).g, down, up, 1.);
    }`;

  const SKY = `
    precision highp float;
    uniform sampler2D tex, lit; uniform vec2 res; uniform float t, vh, px, dip;
    uniform vec3 sky[4], cl[3]; uniform float lining, glow, under, mist, sun; uniform vec4 quiet;
    float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+19.)*.15; }
    float edgeLight;
    // One bank of cloud over what is behind it. top and tall are its place at rest, stop is where its base ends up (all in screen heights).
    vec3 bank(vec3 col, vec2 q, float top, float tall, float stop, float speed, float phase, float haze){
      float h = tall*vh, w = h*(525./773.), body = h*1.16;
      q.y += dip*(top*vh+body-stop*vh);
      float y0 = q.y-top*vh;
      if (y0 < -h*.1 || y0 > body*1.12) return col;
      q.x += sin(q.y*.011+t*.55+phase*9.)*7.+sin(q.y*.027-t*.8)*3.;
      q.y += sin(q.x*.008+t*.45+phase*5.)*9.;
      vec2 u = vec2(fract((q.x+t*speed)/w+phase), (q.y-top*vh)/h);
      float deep = u.y;
      if (u.y < 0.) return col;
      u.y = u.y > .999 ? max(.55, 1.998-u.y) : u.y;
      vec4 s = texture2D(tex, u); vec3 e = texture2D(lit, u).rgb;
      float l = dot(s.rgb, vec3(.299,.587,.114));
      vec3 c = mix(mix(cl[0],cl[1],clamp((l-.63)/.16,0.,1.)), cl[2], clamp((l-.79)/.15,0.,1.));
      float vary = .5+.5*sin(u.x*18.85+phase*20.+sin(u.y*13.)*2.);
      float on = edgeLight*lining;
      // bases: shaded, then warmed from below by the low sun
      float base = smoothstep(.45, 1.1, deep);
      c *= 1.-.1*base*under;
      c = mix(c, vec3(.985,.83,.50), base*under*.3*(.45+.55*smoothstep(.6,.92,l)));
      c = mix(c, vec3(1.,.94,.72), e.b*.6*on);
      c = mix(c, vec3(1.,.80,.22), e.g*(.34+.24*vary)*on);
      c = mix(c, vec3(1.,.998,.965), clamp(e.r*(.35+.75*vary)*on*1.15,0.,1.));
      float fray = fbm(vec2(q.x*.006+phase*31., q.y*.011));
      float a = s.a*(1.-smoothstep(.80,1.12, deep+(fray-.5)*.42));
      return mix(col, c, a*haze);
    }
    float hills(float x, float k, float s){ return sin(x*k+s)*.5+sin(x*k*2.3+s*3.)*.24+sin(x*k*5.1+s*7.)*.09; }
    // a row of small-town roofs, in screen pixels above the ridge
    // a small town: straight walls and pitched roofs, each house level with the ridge under its middle. Returns the roof line's y.
    float town(float x, float unit, float ridge){
      float i = floor(x/unit), f = fract(x/unit), mid = (i+.5)*unit, r = hash(vec2(i,3.7));
      if (r < .22 || noise(vec2(mid*.006,2.)) < .42 || f < .07 || f > .93) return 1e5;
      float wall = unit*(.40+.42*hash(vec2(i,9.1)));
      float roof = r > .5 ? unit*.42*(1.-abs(f*2.-1.)) : (abs(f-.3) < .07 ? unit*.16 : 0.);
      return ridge-hills(mid,.0031,4.1)*vh*.03-wall-roof;
    }
    void main(){
      vec2 q = vec2(gl_FragCoord.x, res.y-gl_FragCoord.y)/px;
      float W = res.x/px, y = q.y/vh;
      vec3 col = mix(sky[0], sky[1], smoothstep(0.,.42,y));
      col = mix(col, sky[2], smoothstep(.36,.58,y)); col = mix(col, sky[3], smoothstep(.54,.72,y));
      vec2 sd = vec2((q.x-W*.5)/vh, y-.66);
      float r = length(sd*vec2(.8,1.));
      col = mix(col, vec3(1.,.915,.66), exp(-r*r/.07)*sun*.7);
      float disc = length(vec2(sd.x, y-.70));
      col = mix(col, vec3(1.,.93,.62), exp(-disc*disc/.006)*sun*.8);
      col = mix(col, vec3(1.,.80,.05), (1.-smoothstep(.044,.0465,disc))*sun);
      vec2 b = abs(q-quiet.xy)-quiet.zw;
      edgeLight = mix(.16, 1., smoothstep(-20.,70.,max(b.x,b.y)))*(.55+.45*exp(-r*r/.8));
      float wide = max(W,700.)/1150.;
      col = bank(col, q, .42+sin(t*.21)*6./vh, .62*wide+.1, .40, 9., .13, mix(.62,.95,dip));
      col = bank(col, q, .63+sin(t*.27+2.)*8./vh, .66*wide+.1, .27, -17., .57, .92);
      // the ground comes up out of the haze
      float land = smoothstep(.5,.93,dip), lift = (1.-land)*.5*vh;
      vec3 g1 = mix(sky[3], vec3(.76,.70,.60), .5), g2 = vec3(.53,.52,.52), g3 = vec3(.35,.355,.375);
      float y1 = vh*.755+lift*.6-hills(q.x,.0042,1.3)*vh*.035;
      col = mix(col, mix(g1, sky[3], smoothstep(0.,vh*.16,q.y-y1)*.45), smoothstep(0.,1.5,q.y-y1)*land);
      float r2 = vh*.835+lift*.9, x2 = q.x-W*.5+1010., y2 = r2-hills(x2,.0031,4.1)*vh*.03;
      col = mix(col, mix(g2, g1, smoothstep(0.,vh*.15,q.y-y2)*.7), smoothstep(-.6,.6,q.y-min(y2, town(x2, 20., r2)))*land);
      float y3 = vh*.93+lift*1.3-hills(q.x,.0023,.6)*vh*.035;
      col = mix(col, mix(g3, g2, smoothstep(0.,vh*.12,q.y-y3)*.5), smoothstep(0.,1.5,q.y-y3)*land);
      col = mix(col, vec3(1.,.92,.62), exp(-r*r/.12)*land*.28);
      col = bank(col, q, .82+sin(t*.33+4.)*10./vh, .72*wide+.12, -.2, 30., .86, 1.);
      col = mix(col, vec3(1.,.925,.72), exp(-pow(length(vec2(sd.x*1.0,(y-.63)*1.35))/.36,2.))*glow);
      float m = mist*(.72+.55*fbm(q*vec2(.0022,.0034)+vec2(t*.03,dip*3.)));
      col = mix(col, vec3(.945,.94,.925), clamp(m,0.,.92));
      col += (hash(gl_FragCoord.xy+fract(t))-.5)/200.;
      gl_FragColor = vec4(col, 1.);
    }`;

  function program(source) {
    const made = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, source]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(shader)); return null; }
      gl.attachShader(made, shader);
    }
    gl.bindAttribLocation(made, 0, 'p');
    gl.linkProgram(made);
    return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null;
  }
  const edges = program(EDGES); const spill = program(SPILL); const main = program(SKY);
  if (!edges || !spill || !main) { giveUp(); return; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  function texture(width, height, image) {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return made;
  }
  function bake(using, from) {
    const [width, height] = [1050, 1546];
    const target = texture(width, height);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    gl.viewport(0, 0, width, height);
    gl.useProgram(using); gl.bindTexture(gl.TEXTURE_2D, from);
    gl.uniform2f(gl.getUniformLocation(using, 'size'), width, height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(frame);
    return target;
  }

  const at = {};
  for (const name of ['tex', 'lit', 'res', 't', 'vh', 'px', 'dip', 'sky', 'cl', 'lining', 'glow', 'under', 'mist', 'sun', 'quiet']) at[name] = gl.getUniformLocation(main, name);
  const mix = (a, b, k) => a + (b - a) * k;
  let width = 1; let height = 1; let under = 0; let track = 1; let top = 0; let box = [0, 0, 0, 0];
  let dip = 0; let ready = false; let last = 0;
  const start = performance.now();

  function size() {
    width = canvas.clientWidth; const full = canvas.clientHeight;
    // the scene is composed for the screen; what is below it (--under) only shows behind a phone's toolbar
    under = parseFloat(getComputedStyle(canvas).getPropertyValue('--under')) || 0; height = full - under;
    const scale = Math.min(window.devicePixelRatio || 1, 1.25);
    const [w, h] = [Math.round(width * scale), Math.round(full * scale)];
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(at.res, w, h); gl.uniform1f(at.px, scale); gl.uniform1f(at.vh, height);
    const r = hero.getBoundingClientRect(); const c = copy.getBoundingClientRect();
    top = r.top + window.scrollY; track = Math.max(1, r.height - full);
    box = [width / 2, c.top - r.top + c.height / 2, Math.min(430, width / 2), c.height / 2];
  }
  const goal = () => (still ? 0 : Math.min(1, Math.max(0, (window.scrollY - top) / track)));
  function draw(now) {
    let i = 0; while (i < STOPS.length - 2 && dip > STOPS[i + 1].at) i += 1;
    const [a, b] = [STOPS[i], STOPS[i + 1]];
    let k = Math.min(1, (dip - a.at) / (b.at - a.at)); k = k * k * (3 - 2 * k);
    const blend = key => new Float32Array(a[key].flatMap((rgb, n) => rgb.map((v, m) => mix(v, b[key][n][m], k) / 255)));
    gl.uniform3fv(at.sky, blend('sky')); gl.uniform3fv(at.cl, blend('cloud'));
    for (const key of ['lining', 'glow', 'under', 'mist', 'sun']) gl.uniform1f(at[key], mix(a[key], b[key], k));
    gl.uniform1f(at.dip, dip); gl.uniform1f(at.t, still ? 0 : (now - start) / 1000);
    // keep bright edges off the words, wherever they have scrolled to
    gl.uniform4f(at.quiet, box[0], box[1] - Math.max(0, Math.min(track, window.scrollY - top)), box[2], box[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // One loop for the page's life. It draws only while the hero is on screen: every frame while sinking, about 30 a second at rest.
  function loop(now) {
    requestAnimationFrame(loop);
    if (window.scrollY > top + track + height + under) return;
    const to = goal(); const moving = Math.abs(to - dip) > 0.0004;
    if (!moving && now - last < 32) return;
    dip = moving ? mix(dip, to, 1 - Math.exp(-Math.min(100, now - last) / 110)) : to;
    last = now; draw(now);
  }

  const image = new Image();
  image.onload = () => {
    const cloud = texture(0, 0, image);
    const lit = bake(spill, bake(edges, cloud));
    gl.useProgram(main);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lit);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cloud);
    gl.uniform1i(at.tex, 0); gl.uniform1i(at.lit, 1);
    ready = true; size(); dip = goal(); draw(performance.now());
    if (!still) requestAnimationFrame(loop);
  };
  image.src = '/home-assets/sky-clouds.webp';
  if ('ResizeObserver' in window) {
    const watch = new ResizeObserver(() => { if (ready) { size(); draw(performance.now()); } });
    watch.observe(hero, { box: 'border-box' }); watch.observe(canvas); watch.observe(copy);
  }
})();
