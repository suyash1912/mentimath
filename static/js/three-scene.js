(function () {
  const canvas = document.getElementById("hero-canvas");
  if (!canvas || !window.THREE) {
    return;
  }

  const isTouch = window.matchMedia("(hover: none)").matches;
  if (isTouch) {
    document.body.dataset.touch = "true";
    return;
  }

  const THREE_NS = window.THREE;
  const scene = new THREE_NS.Scene();
  const camera = new THREE_NS.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 0.2, 9);

  const renderer = new THREE_NS.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE_NS.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const root = new THREE_NS.Group();
  scene.add(root);

  const wireGeometry = new THREE_NS.EdgesGeometry(new THREE_NS.IcosahedronGeometry(2.5, 0));
  const wirePositions = wireGeometry.attributes.position.array;
  const wireColors = [];
  const amber = new THREE_NS.Color("#f59e0b");
  const cyan = new THREE_NS.Color("#06b6d4");
  const purple = new THREE_NS.Color("#8b5cf6");

  for (let index = 0; index < wirePositions.length; index += 3) {
    const y = wirePositions[index + 1];
    const t = (y + 2.5) / 5;
    const color = amber.clone().lerp(cyan, t);
    if (t > 0.62) {
      color.lerp(purple, (t - 0.62) / 0.38);
    }
    wireColors.push(color.r, color.g, color.b);
  }

  wireGeometry.setAttribute("color", new THREE_NS.Float32BufferAttribute(wireColors, 3));
  const wireframe = new THREE_NS.LineSegments(
    wireGeometry,
    new THREE_NS.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
    })
  );
  root.add(wireframe);

  const glowWire = new THREE_NS.LineSegments(
    wireGeometry.clone(),
    new THREE_NS.LineBasicMaterial({
      color: new THREE_NS.Color("#f8fafc"),
      transparent: true,
      opacity: 0.16,
      blending: THREE_NS.AdditiveBlending,
    })
  );
  glowWire.scale.setScalar(1.045);
  root.add(glowWire);

  const brightCore = new THREE_NS.Mesh(
    new THREE_NS.IcosahedronGeometry(1.82, 0),
    new THREE_NS.MeshBasicMaterial({
      color: new THREE_NS.Color("#06b6d4"),
      transparent: true,
      opacity: 0.07,
      wireframe: true,
      blending: THREE_NS.AdditiveBlending,
    })
  );
  root.add(brightCore);

  const swirlCount = 2000;
  const swirlGeometry = new THREE_NS.BufferGeometry();
  const swirlPositions = new Float32Array(swirlCount * 3);
  const swirlMeta = new Float32Array(swirlCount * 4);

  for (let index = 0; index < swirlCount; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 2.8 + Math.random() * 7.8;
    const spin = radius * 0.42;
    const y = (Math.random() - 0.5) * 4.2;
    swirlPositions[index * 3] = Math.cos(angle + spin) * radius;
    swirlPositions[index * 3 + 1] = y;
    swirlPositions[index * 3 + 2] = Math.sin(angle + spin) * radius;
    swirlMeta[index * 4] = angle;
    swirlMeta[index * 4 + 1] = radius;
    swirlMeta[index * 4 + 2] = y;
    swirlMeta[index * 4 + 3] = 0.002 + Math.random() * 0.005;
  }

  swirlGeometry.setAttribute("position", new THREE_NS.BufferAttribute(swirlPositions, 3));
  const swirlMaterial = new THREE_NS.PointsMaterial({
    color: 0xffffff,
    size: 0.045,
    transparent: true,
    opacity: 0.15,
    depthWrite: false,
    blending: THREE_NS.AdditiveBlending,
  });
  const swirl = new THREE_NS.Points(swirlGeometry, swirlMaterial);
  scene.add(swirl);

  function createSymbolTexture(symbol) {
    const size = 128;
    const textureCanvas = document.createElement("canvas");
    textureCanvas.width = size;
    textureCanvas.height = size;
    const context = textureCanvas.getContext("2d");
    if (!context) {
      return null;
    }

    context.clearRect(0, 0, size, size);
    context.font = "700 72px Syne, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";

    const gradient = context.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, "#f59e0b");
    gradient.addColorStop(0.55, "#06b6d4");
    gradient.addColorStop(1, "#8b5cf6");
    context.fillStyle = gradient;
    context.shadowColor = "rgba(245, 158, 11, 0.5)";
    context.shadowBlur = 12;
    context.fillText(symbol, size / 2, size / 2 + 2);
    const texture = new THREE_NS.CanvasTexture(textureCanvas);
    texture.needsUpdate = true;
    return texture;
  }

  const symbols = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "+", "x", "/", "sqrt"];
  const symbolTextures = symbols.reduce((map, symbol) => {
    map[symbol] = createSymbolTexture(symbol);
    return map;
  }, {});

  const numberGroup = new THREE_NS.Group();
  const numberSprites = [];
  for (let index = 0; index < 140; index += 1) {
    const symbol = symbols[index % symbols.length];
    const sprite = new THREE_NS.Sprite(
      new THREE_NS.SpriteMaterial({
        map: symbolTextures[symbol],
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        blending: THREE_NS.AdditiveBlending,
      })
    );
    const radius = 4 + Math.random() * 8.5;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    sprite.position.set(
      radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi) * 0.55,
      radius * Math.sin(phi) * Math.sin(theta)
    );
    const scale = 0.22 + Math.random() * 0.2;
    sprite.scale.setScalar(scale);
    sprite.userData = {
      base: sprite.position.clone(),
      velocity: 0.001 + Math.random() * 0.003,
      wobble: Math.random() * Math.PI * 2,
    };
    numberGroup.add(sprite);
    numberSprites.push(sprite);
  }
  scene.add(numberGroup);

  const ambient = new THREE_NS.AmbientLight(0xffffff, 0.6);
  scene.add(ambient);
  const cyanLight = new THREE_NS.PointLight("#06b6d4", 2.4, 40);
  cyanLight.position.set(6, 4, 8);
  scene.add(cyanLight);
  const amberLight = new THREE_NS.PointLight("#f59e0b", 2.1, 40);
  amberLight.position.set(-6, -2, 8);
  scene.add(amberLight);

  const mouse = { x: 0, y: 0 };
  let targetX = 0;
  let targetY = 0;

  function handleMouseMove(event) {
    mouse.x = event.clientX / window.innerWidth - 0.5;
    mouse.y = event.clientY / window.innerHeight - 0.5;
    targetX = mouse.x * 0.7;
    targetY = mouse.y * 0.5;
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  window.addEventListener("mousemove", handleMouseMove);
  window.addEventListener("resize", resize);

  const clock = new THREE_NS.Clock();

  function animate() {
    const time = clock.getElapsedTime();
    const positions = swirlGeometry.attributes.position.array;

    for (let index = 0; index < swirlCount; index += 1) {
      const metaIndex = index * 4;
      const angle = swirlMeta[metaIndex] + time * swirlMeta[metaIndex + 3];
      const radius = swirlMeta[metaIndex + 1];
      const baseY = swirlMeta[metaIndex + 2];
      const wave = Math.sin(time * 1.4 + angle * 2.2) * 0.18;
      positions[index * 3] = Math.cos(angle + radius * 0.3) * radius;
      positions[index * 3 + 1] = baseY + wave;
      positions[index * 3 + 2] = Math.sin(angle + radius * 0.3) * radius;
    }
    swirlGeometry.attributes.position.needsUpdate = true;

    numberSprites.forEach((sprite, index) => {
      const drift = Math.sin(time * 0.8 + sprite.userData.wobble + index * 0.12) * 0.22;
      const lift = Math.cos(time * 0.6 + sprite.userData.wobble) * 0.14;
      sprite.position.x = sprite.userData.base.x + drift + targetX * 0.45;
      sprite.position.y = sprite.userData.base.y + lift - targetY * 0.35;
      sprite.position.z = sprite.userData.base.z + Math.sin(time * 0.5 + index) * 0.12;
      sprite.material.rotation = time * sprite.userData.velocity * 3;
    });

    root.rotation.x += 0.0024;
    root.rotation.y += 0.003;
    root.rotation.z += 0.0013;
    root.position.x += (targetX - root.position.x) * 0.04;
    root.position.y += (-targetY - root.position.y) * 0.04;

    swirl.rotation.y += 0.0008;
    numberGroup.rotation.y -= 0.0009;
    numberGroup.position.x += (targetX * 0.7 - numberGroup.position.x) * 0.03;
    numberGroup.position.y += (-targetY * 0.6 - numberGroup.position.y) * 0.03;

    camera.position.y = Math.sin(time / 3) * 0.2;
    camera.position.x += (targetX * 0.5 - camera.position.x) * 0.03;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
    window.requestAnimationFrame(animate);
  }

  animate();
})();
