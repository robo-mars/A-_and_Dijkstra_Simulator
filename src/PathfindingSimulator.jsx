import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const PathfindingSimulator = () => {
  const mountRef = useRef(null);
  const [algorithm, setAlgorithm] = useState('astar');
  const [editMode, setEditMode] = useState('start');
  const [speed, setSpeed] = useState(50);
  const [gridSize, setGridSize] = useState(15);
  const [explored, setExplored] = useState(0);
  const [pathLength, setPathLength] = useState('-');
  const [status, setStatus] = useState('Ready');
  const [isRunning, setIsRunning] = useState(false);

  // Scene refs
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const gridRef = useRef([]);
  const cellObjectsRef = useRef([]);
  const startPosRef = useRef([1, 1]);
  const goalPosRef = useRef([13, 13]);
  const startMarkerRef = useRef(null);
  const goalMarkerRef = useRef(null);
  const raycasterRef = useRef(new THREE.Raycaster());
  const mouseRef = useRef(new THREE.Vector2());
  const isDraggingRef = useRef(false);
  const isRotatingRef = useRef(false);
  const previousMouseRef = useRef({ x: 0, y: 0 });
  const materialsRef = useRef(null);
  const gridSizeRef = useRef(gridSize);
  const pickingPlaneRef = useRef(null);
  
  // State sync refs to avoid stale closures
  const editModeRef = useRef('start');
  const speedRef = useRef(50);
  const isRunningRef = useRef(false);

  const CELL_TYPES = {
    EMPTY: 0,
    WALL: 1,
    EXPLORED: 2,
    PATH: 3
  };

  const createRobot = () => {
    const robot = new THREE.Group();
    const bodyGeometry = new THREE.BoxGeometry(0.6, 0.75, 0.6);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0xb19cd9, metalness: 0.3, roughness: 0.7 });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.y = 0.375;
    body.castShadow = true;
    robot.add(body);
    
    const headGeometry = new THREE.BoxGeometry(0.45, 0.45, 0.45);
    const headMaterial = new THREE.MeshStandardMaterial({ color: 0xa78bca, metalness: 0.4, roughness: 0.6 });
    const head = new THREE.Mesh(headGeometry, headMaterial);
    head.position.y = 0.975;
    head.castShadow = true;
    robot.add(head);
    
    const eyeGeometry = new THREE.SphereGeometry(0.075, 8, 8);
    const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x00ffff, emissiveIntensity: 0.5 });
    const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    leftEye.position.set(-0.12, 1.05, 0.225);
    robot.add(leftEye);
    const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial.clone());
    rightEye.position.set(0.12, 1.05, 0.225);
    robot.add(rightEye);
    
    const armGeometry = new THREE.BoxGeometry(0.225, 0.6, 0.225);
    const armMaterial = new THREE.MeshStandardMaterial({ color: 0xa78bca, metalness: 0.3, roughness: 0.7 });
    const leftArm = new THREE.Mesh(armGeometry, armMaterial);
    leftArm.position.set(-0.45, 0.375, 0);
    leftArm.castShadow = true;
    robot.add(leftArm);
    const rightArm = new THREE.Mesh(armGeometry, armMaterial.clone());
    rightArm.position.set(0.45, 0.375, 0);
    rightArm.castShadow = true;
    robot.add(rightArm);
    
    const legGeometry = new THREE.BoxGeometry(0.225, 0.45, 0.225);
    const legMaterial = new THREE.MeshStandardMaterial({ color: 0x9d7eb8, metalness: 0.3, roughness: 0.7 });
    const leftLeg = new THREE.Mesh(legGeometry, legMaterial);
    leftLeg.position.set(-0.15, -0.225, 0);
    leftLeg.castShadow = true;
    robot.add(leftLeg);
    const rightLeg = new THREE.Mesh(legGeometry, legMaterial.clone());
    rightLeg.position.set(0.15, -0.225, 0);
    rightLeg.castShadow = true;
    robot.add(rightLeg);
    return robot;
  };

  const createCoin = () => {
    const coin = new THREE.Group();
    const coinGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 32);
    const coinMaterial = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8, roughness: 0.2, emissive: 0xffd700, emissiveIntensity: 0.3 });
    const coinBody = new THREE.Mesh(coinGeometry, coinMaterial);
    coinBody.castShadow = true;
    coin.add(coinBody);
    
    const ringGeometry = new THREE.TorusGeometry(0.3, 0.05, 8, 32);
    const ringMaterial = new THREE.MeshStandardMaterial({ color: 0xffaa00, metalness: 0.9, roughness: 0.1 });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = Math.PI / 2;
    coin.add(ring);
    
    const starPoints = [];
    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
      starPoints.push(new THREE.Vector2(Math.cos(angle) * 0.15, Math.sin(angle) * 0.15));
      const innerAngle = angle + Math.PI / 5;
      starPoints.push(new THREE.Vector2(Math.cos(innerAngle) * 0.08, Math.sin(innerAngle) * 0.08));
    }
    const starShape = new THREE.Shape(starPoints);
    const starGeometry = new THREE.ExtrudeGeometry(starShape, { depth: 0.02, bevelEnabled: false });
    const starMaterial = new THREE.MeshStandardMaterial({ color: 0xffcc00, metalness: 1, roughness: 0 });
    const star = new THREE.Mesh(starGeometry, starMaterial);
    star.rotation.x = -Math.PI / 2;
    star.position.y = 0.06;
    coin.add(star);
    return coin;
  };

  const createTree = () => {
    const tree = new THREE.Group();
    const trunkGeometry = new THREE.CylinderGeometry(0.15, 0.2, 1.5, 8);
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x463020, roughness: 0.9 });
    const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
    trunk.position.y = 0.75;
    trunk.castShadow = true;
    tree.add(trunk);
    const layerHeights = [1.8, 2.3, 2.7];
    const layerScales = [1.2, 0.9, 0.6];
    layerHeights.forEach((height, i) => {
      const leavesGeometry = new THREE.ConeGeometry(layerScales[i], 0.8, 8);
      const leavesMaterial = new THREE.MeshStandardMaterial({ color: 0x285a32, roughness: 0.8 });
      const leaves = new THREE.Mesh(leavesGeometry, leavesMaterial);
      leaves.position.y = height;
      leaves.castShadow = true;
      tree.add(leaves);
    });
    return tree;
  };

  const createCow = () => {
    const cow = new THREE.Group();
    
    // Body
    const bodyGeometry = new THREE.CapsuleGeometry(0.3, 0.8, 8, 8);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.7 });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.castShadow = true;
    cow.add(body);
    
    // Head
    const headGeometry = new THREE.SphereGeometry(0.22, 8, 8);
    const headMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 });
    const head = new THREE.Mesh(headGeometry, headMaterial);
    head.position.set(0, 0.4, -0.5);
    head.castShadow = true;
    cow.add(head);
    
    // Horns
    const hornGeometry = new THREE.ConeGeometry(0.05, 0.5, 8);
    const hornMaterial = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.8 });
    const leftHorn = new THREE.Mesh(hornGeometry, hornMaterial);
    leftHorn.position.set(-0.18, 0.75, -0.5);
    leftHorn.rotation.z = -0.5;
    leftHorn.castShadow = true;
    cow.add(leftHorn);
    const rightHorn = new THREE.Mesh(hornGeometry, hornMaterial);
    rightHorn.position.set(0.18, 0.75, -0.5);
    rightHorn.rotation.z = 0.5;
    rightHorn.castShadow = true;
    cow.add(rightHorn);
    
    // Snout
    const snoutGeometry = new THREE.SphereGeometry(0.08, 8, 8);
    const snoutMaterial = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.7 });
    const snout = new THREE.Mesh(snoutGeometry, snoutMaterial);
    snout.position.set(0, 0.3, -0.65);
    snout.castShadow = true;
    cow.add(snout);
    
    // Legs
    const legGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.7, 8);
    const legMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 });
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(legGeometry, legMaterial);
      const xPos = (i < 2 ? -1 : 1) * 0.2;
      const zPos = (i % 2 === 0 ? -1 : 1) * 0.2;
      leg.position.set(xPos, -0.4, zPos);
      leg.castShadow = true;
      cow.add(leg);
    }
    
    return cow;
  };

  const createSheep = () => {
    const sheep = new THREE.Group();
    
    // Wool body
    const bodyGeometry = new THREE.SphereGeometry(0.35, 8, 8);
    const woolMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const body = new THREE.Mesh(bodyGeometry, woolMaterial);
    body.castShadow = true;
    sheep.add(body);
    
    // Head
    const headGeometry = new THREE.SphereGeometry(0.2, 8, 8);
    const headMaterial = new THREE.MeshStandardMaterial({ color: 0xd4a574, roughness: 0.8 });
    const head = new THREE.Mesh(headGeometry, headMaterial);
    head.position.set(0, 0.3, -0.45);
    head.castShadow = true;
    sheep.add(head);
    
    // Ears
    const earGeometry = new THREE.SphereGeometry(0.08, 8, 8);
    const leftEar = new THREE.Mesh(earGeometry, headMaterial);
    leftEar.position.set(-0.14, 0.52, -0.4);
    leftEar.castShadow = true;
    sheep.add(leftEar);
    const rightEar = new THREE.Mesh(earGeometry, headMaterial);
    rightEar.position.set(0.14, 0.52, -0.4);
    rightEar.castShadow = true;
    sheep.add(rightEar);
    
    // Eyes
    const eyeGeometry = new THREE.SphereGeometry(0.05, 8, 8);
    const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x000000 });
    const leftEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    leftEye.position.set(-0.08, 0.38, -0.62);
    sheep.add(leftEye);
    const rightEye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    rightEye.position.set(0.08, 0.38, -0.62);
    sheep.add(rightEye);
    
    // Legs
    const legGeometry = new THREE.CylinderGeometry(0.07, 0.07, 0.65, 8);
    const legMaterial = new THREE.MeshStandardMaterial({ color: 0xd4a574, roughness: 0.8 });
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(legGeometry, legMaterial);
      const xPos = (i < 2 ? -1 : 1) * 0.18;
      const zPos = (i % 2 === 0 ? -1 : 1) * 0.18;
      leg.position.set(xPos, -0.35, zPos);
      leg.castShadow = true;
      sheep.add(leg);
    }
    
    return sheep;
  };

  const createDeer = () => {
    const deer = new THREE.Group();
    
    // Body
    const bodyGeometry = new THREE.CapsuleGeometry(0.2, 0.8, 8, 8);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x8b6914, roughness: 0.6 });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.castShadow = true;
    deer.add(body);
    
    // Head
    const headGeometry = new THREE.SphereGeometry(0.18, 8, 8);
    const head = new THREE.Mesh(headGeometry, bodyMaterial);
    head.position.set(0, 0.5, -0.5);
    head.castShadow = true;
    deer.add(head);
    
    // Antlers
    const antlerGeometry = new THREE.ConeGeometry(0.04, 0.6, 8);
    const antlerMaterial = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.8 });
    const leftAntler = new THREE.Mesh(antlerGeometry, antlerMaterial);
    leftAntler.position.set(-0.12, 0.85, -0.5);
    leftAntler.rotation.z = 0.4;
    leftAntler.castShadow = true;
    deer.add(leftAntler);
    const rightAntler = new THREE.Mesh(antlerGeometry, antlerMaterial);
    rightAntler.position.set(0.12, 0.85, -0.5);
    rightAntler.rotation.z = -0.4;
    rightAntler.castShadow = true;
    deer.add(rightAntler);
    
    // Legs
    const legGeometry = new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8);
    const legMaterial = new THREE.MeshStandardMaterial({ color: 0x654321, roughness: 0.7 });
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(legGeometry, legMaterial);
      const xPos = (i < 2 ? -1 : 1) * 0.15;
      const zPos = (i % 2 === 0 ? -1 : 1) * 0.15;
      leg.position.set(xPos, -0.35, zPos);
      leg.castShadow = true;
      deer.add(leg);
    }
    
    return deer;
  };

  const createSnowParticles = () => {
    const snowGroup = new THREE.Group();
    const snowCount = 800;
    const snowflakes = [];
    
    for (let i = 0; i < snowCount; i++) {
      // Create snowflake from multiple small spheres
      const flakeGeometry = new THREE.IcosahedronGeometry(0.15, 2);
      const flakeMaterial = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.7,
        metalness: 0.1,
        emissive: 0xffffff,
        emissiveIntensity: 0.3
      });
      const snowflake = new THREE.Mesh(flakeGeometry, flakeMaterial);
      
      snowflake.position.set(
        (Math.random() - 0.5) * 60,
        Math.random() * 40,
        (Math.random() - 0.5) * 60
      );
      
      snowflake.scale.setScalar(Math.random() * 0.8 + 0.5);
      snowflake.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      );
      
      snowflake.userData.velocity = {
        x: (Math.random() - 0.5) * 0.08,
        y: -0.04 - Math.random() * 0.03,
        z: (Math.random() - 0.5) * 0.08
      };
      
      snowflake.userData.rotation = {
        x: (Math.random() - 0.5) * 0.01,
        y: (Math.random() - 0.5) * 0.01,
        z: (Math.random() - 0.5) * 0.01
      };
      
      snowGroup.add(snowflake);
      snowflakes.push(snowflake);
    }
    
    snowGroup.userData.snowflakes = snowflakes;
    return snowGroup;
  };

  const createMarkers = (scene) => {
    const robot = createRobot();
    robot.position.set(startPosRef.current[0], 0.5, startPosRef.current[1]);
    scene.add(robot);
    startMarkerRef.current = robot;
    const coin = createCoin();
    coin.position.set(goalPosRef.current[0], 0.5, goalPosRef.current[1]);
    scene.add(coin);
    goalMarkerRef.current = coin;
  };

  const updateMarkers = () => {
    if (startMarkerRef.current) {
      startMarkerRef.current.position.set(startPosRef.current[0], 0.5, startPosRef.current[1]);
    }
    if (goalMarkerRef.current) {
      goalMarkerRef.current.position.set(goalPosRef.current[0], 0.5, goalPosRef.current[1]);
    }
  };

  const updateStartMarker = () => {
    if (startMarkerRef.current) {
      startMarkerRef.current.position.set(startPosRef.current[0], 0.5, startPosRef.current[1]);
    }
  };

  const updateGoalMarker = () => {
    if (goalMarkerRef.current) {
      goalMarkerRef.current.position.set(goalPosRef.current[0], 0.5, goalPosRef.current[1]);
    }
  };

  const clearGrid = () => {
    cellObjectsRef.current.forEach(row => {
      row.forEach(cell => {
        if (cell && sceneRef.current) {
          sceneRef.current.remove(cell);
          cell.geometry.dispose();
          cell.material.dispose();
        }
      });
    });
    if (startMarkerRef.current && sceneRef.current) {
      sceneRef.current.remove(startMarkerRef.current);
    }
    if (goalMarkerRef.current && sceneRef.current) {
      sceneRef.current.remove(goalMarkerRef.current);
    }
  };

  const createBush = () => {
    const bush = new THREE.Group();
    
    // Main bush body (multiple spheres)
    const bushMaterial = new THREE.MeshStandardMaterial({ color: 0x2d5016, roughness: 0.8 });
    
    // Center sphere
    const mainGeometry = new THREE.SphereGeometry(0.6, 8, 8);
    const mainBush = new THREE.Mesh(mainGeometry, bushMaterial);
    mainBush.castShadow = true;
    mainBush.receiveShadow = true;
    bush.add(mainBush);
    
    // Side spheres for fullness
    for (let i = 0; i < 4; i++) {
      const angle = (Math.PI * 2 / 4) * i;
      const sideGeometry = new THREE.SphereGeometry(0.4, 8, 8);
      const sideBush = new THREE.Mesh(sideGeometry, bushMaterial.clone());
      sideBush.position.set(Math.cos(angle) * 0.4, 0, Math.sin(angle) * 0.4);
      sideBush.castShadow = true;
      sideBush.receiveShadow = true;
      bush.add(sideBush);
    }
    
    // Top sphere for roundness
    const topGeometry = new THREE.SphereGeometry(0.35, 8, 8);
    const topBush = new THREE.Mesh(topGeometry, bushMaterial.clone());
    topBush.position.y = 0.5;
    topBush.castShadow = true;
    topBush.receiveShadow = true;
    bush.add(topBush);
    
    return bush;
  };

  const createFence = (scene, size) => {
    const fenceHeight = 0.8;
    const fenceThickness = 0.15;
    const fenceMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x8B4513, 
      roughness: 0.8,
      metalness: 0.1
    });
    
    // North fence (positive Z)
    const northGeometry = new THREE.BoxGeometry(size + fenceThickness * 2, fenceHeight, fenceThickness);
    const northFence = new THREE.Mesh(northGeometry, fenceMaterial);
    northFence.position.set(size / 2 - 0.5, fenceHeight / 2, -0.5 - fenceThickness / 2);
    northFence.castShadow = true;
    northFence.receiveShadow = true;
    scene.add(northFence);
    
    // South fence (negative Z)
    const southFence = new THREE.Mesh(northGeometry, fenceMaterial);
    southFence.position.set(size / 2 - 0.5, fenceHeight / 2, size - 0.5 + fenceThickness / 2);
    southFence.castShadow = true;
    southFence.receiveShadow = true;
    scene.add(southFence);
    
    // East fence (positive X)
    const eastGeometry = new THREE.BoxGeometry(fenceThickness, fenceHeight, size);
    const eastFence = new THREE.Mesh(eastGeometry, fenceMaterial);
    eastFence.position.set(-0.5 - fenceThickness / 2, fenceHeight / 2, size / 2 - 0.5);
    eastFence.castShadow = true;
    eastFence.receiveShadow = true;
    scene.add(eastFence);
    
    // West fence (negative X)
    const westFence = new THREE.Mesh(eastGeometry, fenceMaterial);
    westFence.position.set(size - 0.5 + fenceThickness / 2, fenceHeight / 2, size / 2 - 0.5);
    westFence.castShadow = true;
    westFence.receiveShadow = true;
    scene.add(westFence);
    
    // Add bushes around the fence perimeter in a square pattern
    const bushDistance = 1.5;
    const bushSpacing = 1.2;
    
    // North side bushes
    for (let i = 0; i < gridSize; i += bushSpacing) {
      const bush = createBush();
      bush.position.set(i, 0.5, -0.5 - bushDistance);
      bush.scale.setScalar(0.7 + Math.random() * 0.4);
      scene.add(bush);
    }
    
    // South side bushes
    for (let i = 0; i < gridSize; i += bushSpacing) {
      const bush = createBush();
      bush.position.set(i, 0.5, gridSize - 0.5 + bushDistance);
      bush.scale.setScalar(0.7 + Math.random() * 0.4);
      scene.add(bush);
    }
    
    // West side bushes
    for (let i = 0; i < gridSize; i += bushSpacing) {
      const bush = createBush();
      bush.position.set(-0.5 - bushDistance, 0.5, i);
      bush.scale.setScalar(0.7 + Math.random() * 0.4);
      scene.add(bush);
    }
    
    // East side bushes
    for (let i = 0; i < gridSize; i += bushSpacing) {
      const bush = createBush();
      bush.position.set(gridSize - 0.5 + bushDistance, 0.5, i);
      bush.scale.setScalar(0.7 + Math.random() * 0.4);
      scene.add(bush);
    }
    
    // Add animals near the grid
    const animalDistance = 6;
    const animalPositions = [
      { x: -animalDistance, z: gridSize / 4 },
      { x: -animalDistance, z: (gridSize * 3) / 4 },
      { x: gridSize + animalDistance, z: gridSize / 3 },
      { x: gridSize / 3, z: -animalDistance },
      { x: (gridSize * 2) / 3, z: gridSize + animalDistance }
    ];
    
    // Cows
    const cow1 = createCow();
    cow1.position.set(animalPositions[0].x, 0, animalPositions[0].z);
    cow1.scale.setScalar(0.85);
    scene.add(cow1);
    
    const cow2 = createCow();
    cow2.position.set(animalPositions[1].x, 0, animalPositions[1].z);
    cow2.scale.setScalar(0.8);
    scene.add(cow2);
    
    // Sheep
    const sheep1 = createSheep();
    sheep1.position.set(animalPositions[2].x, 0, animalPositions[2].z);
    sheep1.scale.setScalar(0.9);
    scene.add(sheep1);
    
    const sheep2 = createSheep();
    sheep2.position.set(animalPositions[3].x, 0, animalPositions[3].z);
    sheep2.scale.setScalar(0.85);
    scene.add(sheep2);
    
    // Deer
    const deer = createDeer();
    deer.position.set(animalPositions[4].x, 0, animalPositions[4].z);
    deer.scale.setScalar(0.9);
    scene.add(deer);
  };

  const initializeGrid = (scene) => {
    const grid = [];
    const cellObjects = [];
    const materials = materialsRef.current;

    for (let x = 0; x < gridSize; x++) {
      grid[x] = [];
      cellObjects[x] = [];
      for (let z = 0; z < gridSize; z++) {
        grid[x][z] = CELL_TYPES.EMPTY;
        const geometry = new THREE.BoxGeometry(0.9, 0.2, 0.9);
        const mesh = new THREE.Mesh(geometry, materials.empty.clone());
        mesh.position.set(x, 0.1, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { x, z, type: CELL_TYPES.EMPTY };
        scene.add(mesh);
        cellObjects[x][z] = mesh;
      }
    }
    gridRef.current = grid;
    cellObjectsRef.current = cellObjects;
    console.log('[init] grid initialized', { size: gridSize, cells: gridSize * gridSize });
    createMarkers(scene);
    createFence(scene, gridSize);
  };

  const setCellType = (x, z, type) => {
    if (x < 0 || x >= gridSize || z < 0 || z >= gridSize) return;
    if (!gridRef.current[x] || !cellObjectsRef.current[x] || !materialsRef.current) return;
    gridRef.current[x][z] = type;
    const cell = cellObjectsRef.current[x][z];
    if (!cell) return;
    const materials = materialsRef.current;
    let material, height;
    switch (type) {
      case CELL_TYPES.WALL:
        material = materials.wall;
        height = 0.6;
        break;
      case CELL_TYPES.EXPLORED:
        material = materials.explored;
        height = 0.2;
        break;
      case CELL_TYPES.PATH:
        material = materials.path;
        height = 0.2;
        break;
      default:
        material = materials.empty;
        height = 0.2;
    }
    cell.material = material.clone();
    cell.scale.y = height / 0.2;
    cell.position.y = height / 2;
    cell.userData.type = type;
  };

  const handleCellClick = (e) => {
    if (!rendererRef.current || !cellObjectsRef.current || !cameraRef.current) return;
    const rect = rendererRef.current.domElement.getBoundingClientRect();
    mouseRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycasterRef.current.setFromCamera(mouseRef.current, cameraRef.current);
    
    const allCells = cellObjectsRef.current.flat().filter(cell => cell && cell.userData);
    const intersects = raycasterRef.current.intersectObjects(allCells);
    
    if (intersects.length === 0) {
      console.log('[click] no cell hit');
      return;
    }
    
    const cell = intersects[0].object;
    if (!cell.userData) return;
    const { x, z } = cell.userData;
    const currentMode = editModeRef.current;
    console.log('[click] hit cell', { x, z, currentMode, editModeState: editMode });
    
    if (currentMode === 'start') {
      startPosRef.current = [x, z];
      updateStartMarker();
      console.log('[start-mode] robot moved to', { x, z });
      return;
    }
    
    if (currentMode === 'goal') {
      goalPosRef.current = [x, z];
      updateGoalMarker();
      console.log('[goal-mode] coin moved to', { x, z });
      return;
    }
    
    if (currentMode === 'wall') {
      if (!(x === startPosRef.current[0] && z === startPosRef.current[1]) &&
          !(x === goalPosRef.current[0] && z === goalPosRef.current[1])) {
        if (gridRef.current[x] && gridRef.current[x][z] !== undefined) {
          const currentType = gridRef.current[x][z];
          const newType = currentType === CELL_TYPES.WALL ? CELL_TYPES.EMPTY : CELL_TYPES.WALL;
          setCellType(x, z, newType);
          console.log('[wall-mode] toggled obstacle at', { x, z }, 'to type:', newType);
        }
      }
      return;
    }
    
    if (currentMode === 'clear') {
      if (!(x === startPosRef.current[0] && z === startPosRef.current[1]) &&
          !(x === goalPosRef.current[0] && z === goalPosRef.current[1])) {
        setCellType(x, z, CELL_TYPES.EMPTY);
        console.log('[clear-mode] cleared cell at', { x, z });
      }
      return;
    }
  };

  const resetVisualization = () => {
    if (!gridRef.current || gridRef.current.length === 0) return;
    const gridLength = gridRef.current.length;
    for (let x = 0; x < gridLength; x++) {
      for (let z = 0; z < gridLength; z++) {
        if (gridRef.current[x] && gridRef.current[x][z] !== undefined &&
            (gridRef.current[x][z] === CELL_TYPES.EXPLORED || gridRef.current[x][z] === CELL_TYPES.PATH)) {
          setCellType(x, z, CELL_TYPES.EMPTY);
        }
      }
    }
    setExplored(0);
    setPathLength('-');
    setStatus('Ready');
    console.log('[reset] visualization cleared');
  };

  const getNeighbors = (x, z) => {
    const neighbors = [];
    if (!gridRef.current || gridRef.current.length === 0) return neighbors;
    const size = gridRef.current.length;
    const directions = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    for (const [dx, dz] of directions) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx >= 0 && nx < size && nz >= 0 && nz < size) {
        if (gridRef.current[nx] && gridRef.current[nx][nz] !== CELL_TYPES.WALL) {
          neighbors.push([nx, nz]);
        }
      }
    }
    return neighbors;
  };

  const heuristic = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

  const reconstructPath = (parent, start, goal) => {
    const path = [];
    let current = goal;
    const startKey = `${start[0]},${start[1]}`;
    let key = `${current[0]},${current[1]}`;
    if (!parent[key] && key !== startKey) return [];
    while (key !== startKey) {
      path.push(current);
      if (!parent[key]) break;
      current = parent[key];
      key = `${current[0]},${current[1]}`;
    }
    path.push(start);
    return path.reverse();
  };

  const dijkstra = async () => {
    if (!gridRef.current || gridRef.current.length === 0) return { explored: [], path: [] };
    const gridLength = gridRef.current.length;
    const distances = {};
    const parent = {};
    const visited = new Set();
    const explored = [];
    const pq = [[0, startPosRef.current]];
    for (let x = 0; x < gridLength; x++) {
      for (let z = 0; z < gridLength; z++) {
        distances[`${x},${z}`] = Infinity;
      }
    }
    distances[`${startPosRef.current[0]},${startPosRef.current[1]}`] = 0;
    while (pq.length > 0) {
      pq.sort((a, b) => a[0] - b[0]);
      const [dist, current] = pq.shift();
      const key = `${current[0]},${current[1]}`;
      if (visited.has(key)) continue;
      visited.add(key);
      explored.push(current);
      if (current[0] === goalPosRef.current[0] && current[1] === goalPosRef.current[1]) break;
      for (const neighbor of getNeighbors(current[0], current[1])) {
        const nKey = `${neighbor[0]},${neighbor[1]}`;
        if (!visited.has(nKey)) {
          const newDist = dist + 1;
          if (newDist < distances[nKey]) {
            distances[nKey] = newDist;
            parent[nKey] = current;
            pq.push([newDist, neighbor]);
          }
        }
      }
    }
    const path = reconstructPath(parent, startPosRef.current, goalPosRef.current);
    return { explored, path };
  };

  const astar = async () => {
    if (!gridRef.current || gridRef.current.length === 0) return { explored: [], path: [] };
    const gridLength = gridRef.current.length;
    const gScore = {};
    const fScore = {};
    const cameFrom = {};
    const openSet = [[0, startPosRef.current]];
    const closedSet = new Set();
    const explored = [];
    for (let x = 0; x < gridLength; x++) {
      for (let z = 0; z < gridLength; z++) {
        gScore[`${x},${z}`] = Infinity;
        fScore[`${x},${z}`] = Infinity;
      }
    }
    const startKey = `${startPosRef.current[0]},${startPosRef.current[1]}`;
    gScore[startKey] = 0;
    fScore[startKey] = heuristic(startPosRef.current, goalPosRef.current);
    while (openSet.length > 0) {
      openSet.sort((a, b) => a[0] - b[0]);
      const [, current] = openSet.shift();
      const key = `${current[0]},${current[1]}`;
      if (closedSet.has(key)) continue;
      closedSet.add(key);
      explored.push(current);
      if (current[0] === goalPosRef.current[0] && current[1] === goalPosRef.current[1]) break;
      for (const neighbor of getNeighbors(current[0], current[1])) {
        const nKey = `${neighbor[0]},${neighbor[1]}`;
        if (closedSet.has(nKey)) continue;
        const tentativeG = gScore[key] + 1;
        if (tentativeG < gScore[nKey]) {
          cameFrom[nKey] = current;
          gScore[nKey] = tentativeG;
          fScore[nKey] = tentativeG + heuristic(neighbor, goalPosRef.current);
          openSet.push([fScore[nKey], neighbor]);
        }
      }
    }
    const path = reconstructPath(cameFrom, startPosRef.current, goalPosRef.current);
    return { explored, path };
  };

  const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  const animateRobotAlongPath = async (path) => {
    if (!path || path.length === 0 || !startMarkerRef.current) {
      console.log('[animate] no path to follow');
      return;
    }
    console.log('[animate] robot navigating path with', path.length, 'cells');
    const initialStartPos = [startPosRef.current[0], startPosRef.current[1]];
    for (let i = 0; i < path.length; i++) {
      const [x, z] = path[i];
      startPosRef.current = [x, z];
      if (startMarkerRef.current) {
        startMarkerRef.current.position.set(x, 0.5, z);
      }
      console.log('[animate-step]', i + 1, '/', path.length, 'robot at', { x, z });
      await sleep(101 - speedRef.current);
    }
    console.log('[animate] robot reached goal, returning to start...');
    
    // Return robot to starting position
    await sleep(500);
    const returnSteps = 30;
    const currentX = startPosRef.current[0];
    const currentZ = startPosRef.current[1];
    
    for (let i = 0; i <= returnSteps; i++) {
      const t = i / returnSteps;
      const x = currentX + (initialStartPos[0] - currentX) * t;
      const z = currentZ + (initialStartPos[1] - currentZ) * t;
      startPosRef.current = [x, z];
      if (startMarkerRef.current) {
        startMarkerRef.current.position.set(x, 0.5, z);
      }
      await sleep(20);
    }
    
    startPosRef.current = initialStartPos;
    if (startMarkerRef.current) {
      startMarkerRef.current.position.set(initialStartPos[0], 0.5, initialStartPos[1]);
    }
    console.log('[animate] robot returned to start position');
  };

  const runPathfinding = async () => {
    if (isRunningRef.current) return;
    setIsRunning(true);
    resetVisualization();
    setStatus('Running...');
    console.log('[run] starting', { algorithm });
    const result = algorithm === 'dijkstra' ? await dijkstra() : await astar();
    console.log('[run] explored count', result.explored.length, 'path length', result.path.length);
    for (let i = 0; i < result.explored.length; i++) {
      const [x, z] = result.explored[i];
      if (!(x === startPosRef.current[0] && z === startPosRef.current[1]) &&
          !(x === goalPosRef.current[0] && z === goalPosRef.current[1])) {
        setCellType(x, z, CELL_TYPES.EXPLORED);
      }
      setExplored(i + 1);
      await sleep(101 - speedRef.current);
    }
    if (result.path.length > 0) {
      for (let i = 1; i < result.path.length - 1; i++) {
        const [x, z] = result.path[i];
        setCellType(x, z, CELL_TYPES.PATH);
        await sleep(101 - speedRef.current);
      }
      setPathLength(result.path.length - 1);
      setStatus('Navigating...');
      
      // Animate robot along the path
      await animateRobotAlongPath(result.path);
      
      setStatus('Complete!');
    } else {
      setStatus('No Path Found');
    }
    setIsRunning(false);
  };

  const loadPreset = (preset) => {
    if (!gridRef.current || gridRef.current.length === 0) return;
    const gridLength = gridRef.current.length;
    for (let x = 0; x < gridLength; x++) {
      for (let z = 0; z < gridLength; z++) {
        setCellType(x, z, CELL_TYPES.EMPTY);
      }
    }
    console.log('[preset] applying', preset);
    if (preset === 'empty') {
      resetVisualization();
      return;
    }
    if (preset === 'maze') {
      for (let x = 0; x < gridLength; x++) {
        for (let z = 0; z < gridLength; z++) {
          if (x % 2 === 0 && z % 2 === 0) {
            setCellType(x, z, CELL_TYPES.WALL);
          }
        }
      }
    } else if (preset === 'random') {
      for (let x = 0; x < gridLength; x++) {
        for (let z = 0; z < gridLength; z++) {
          if (Math.random() < 0.3) {
            setCellType(x, z, CELL_TYPES.WALL);
          }
        }
      }
    } else if (preset === 'spiral') {
      let top = 2, bottom = gridLength - 3, left = 2, right = gridLength - 3;
      while (top <= bottom && left <= right) {
        for (let i = left; i <= right; i++) setCellType(i, top, CELL_TYPES.WALL);
        top++;
        for (let i = top; i <= bottom; i++) setCellType(right, i, CELL_TYPES.WALL);
        right--;
        if (top <= bottom) {
          for (let i = right; i >= left; i--) setCellType(i, bottom, CELL_TYPES.WALL);
          bottom--;
        }
        if (left <= right) {
          for (let i = bottom; i >= top; i--) setCellType(left, i, CELL_TYPES.WALL);
          left++;
        }
      }
    }
    resetVisualization();
    console.log('[preset] applied and reset done');
  };

  // Sync state with refs to ensure closures always have current values
  useEffect(() => {
    editModeRef.current = editMode;
    console.log('[state-sync] editMode updated to:', editMode);
  }, [editMode]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    gridSizeRef.current = gridSize;
  }, [gridSize]);

  useEffect(() => {
    if (!mountRef.current) return;

    const materials = {
      empty: new THREE.MeshStandardMaterial({ color: 0x2d5016, roughness: 0.85, metalness: 0, emissive: 0x1a2e0a, emissiveIntensity: 0.05 }),
      wall: new THREE.MeshStandardMaterial({ color: 0x654321, roughness: 0.8 }),
      explored: new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.5, emissive: 0x60a5fa, emissiveIntensity: 0.1 }),
      path: new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4, emissive: 0xfbbf24, emissiveIntensity: 0.2 }),
      ground: new THREE.MeshStandardMaterial({ color: 0x4c784c, roughness: 0.9 }),
      platform: new THREE.MeshStandardMaterial({ color: 0x3c4650, roughness: 0.7 })
    };
    materialsRef.current = materials;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2a5298);
    scene.fog = new THREE.Fog(0x2a5298, 30, 80);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(gridSize / 2, 20, 5);
    camera.lookAt(gridSize / 2, 0, gridSize / 2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mountRef.current.appendChild(renderer.domElement);
    // Ensure canvas receives pointer events
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.zIndex = '0';
    renderer.domElement.style.pointerEvents = 'auto';
    rendererRef.current = renderer;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(20, 30, 10);
    directionalLight.castShadow = true;
    directionalLight.shadow.camera.left = -30;
    directionalLight.shadow.camera.right = 30;
    directionalLight.shadow.camera.top = 30;
    directionalLight.shadow.camera.bottom = -30;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    scene.add(directionalLight);

    const groundGeometry = new THREE.PlaneGeometry(100, 100);
    const groundMesh = new THREE.Mesh(groundGeometry, materials.ground);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.5;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    const platformGeometry = new THREE.BoxGeometry(gridSize + 1, 0.3, gridSize + 1);
    const platformMesh = new THREE.Mesh(platformGeometry, materials.platform);
    platformMesh.position.set((gridSize - 1) / 2, -0.15, (gridSize - 1) / 2);
    platformMesh.castShadow = true;
    platformMesh.receiveShadow = true;
    scene.add(platformMesh);
    // Invisible picking plane for precise start/goal placement
    const planeGeom = new THREE.PlaneGeometry(gridSize, gridSize);
    const planeMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
    const pickingPlane = new THREE.Mesh(planeGeom, planeMat);
    pickingPlane.rotation.x = -Math.PI / 2;
    pickingPlane.position.set((gridSize - 1) / 2, 0.11, (gridSize - 1) / 2);
    pickingPlane.userData = { type: 'pickingPlane' };
    pickingPlane.raycast = function(raycaster, intersects) {
      THREE.Mesh.prototype.raycast.call(this, raycaster, intersects);
    };
    scene.add(pickingPlane);
    pickingPlaneRef.current = pickingPlane;

    for (let i = 0; i < 80; i++) {
      const angle = Math.random() * Math.PI * 2;
      const minDist = gridSize + 1;
      const maxDist = gridSize + 15;
      const distance = minDist + Math.random() * (maxDist - minDist);
      const x = (gridSize / 2) + Math.cos(angle) * distance;
      const z = (gridSize / 2) + Math.sin(angle) * distance;
      const tree = createTree();
      tree.position.set(x, 0, z);
      tree.scale.setScalar(0.8 + Math.random() * 0.7);
      tree.rotation.y = Math.random() * Math.PI * 2;
      scene.add(tree);
    }

    // Create more mountains with snow
    const createMountain = (x, z, size) => {
      const group = new THREE.Group();
      
      // Mountain base
      const baseGeometry = new THREE.ConeGeometry(size * 0.9, size * 1.5, 12);
      const baseMaterial = new THREE.MeshStandardMaterial({ color: 0x4a5568, roughness: 0.95 });
      const base = new THREE.Mesh(baseGeometry, baseMaterial);
      base.castShadow = true;
      group.add(base);
      
      // Snow on peak only - realistic layered snow
      const snowGeometry = new THREE.ConeGeometry(size * 0.4, size * 0.6, 16);
      const snowMaterial = new THREE.MeshStandardMaterial({ 
        color: 0xf5f5f5, 
        roughness: 0.9,
        metalness: 0,
        emissive: 0xffffff,
        emissiveIntensity: 0.1
      });
      const snow = new THREE.Mesh(snowGeometry, snowMaterial);
      snow.position.y = size * 0.75;
      snow.castShadow = true;
      snow.receiveShadow = true;
      group.add(snow);
      
      // Additional snow layer for depth
      const snowLayer2Geometry = new THREE.ConeGeometry(size * 0.5, size * 0.3, 16);
      const snowLayer2 = new THREE.Mesh(snowLayer2Geometry, snowMaterial.clone());
      snowLayer2.position.y = size * 0.45;
      snowLayer2.castShadow = true;
      snowLayer2.receiveShadow = true;
      group.add(snowLayer2);
      
      // Waterfall (particles flowing down)
      const waterGeometry = new THREE.BoxGeometry(size * 0.15, size * 1.2, 0.1);
      const waterMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x4db8ff, 
        transparent: true, 
        opacity: 0.6,
        metalness: 0.7,
        roughness: 0.2
      });
      const waterfall = new THREE.Mesh(waterGeometry, waterMaterial);
      waterfall.position.set(size * 0.2, size * 0.3, 0);
      waterfall.castShadow = true;
      group.userData.waterfall = waterfall;
      group.add(waterfall);
      
      group.position.set(x, 0, z);
      group.rotation.y = Math.random() * Math.PI * 2;
      return group;
    };
    
    // Create 8 mountains in a circle around the grid
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 / 8) * i + (Math.random() - 0.5) * 0.3;
      const mountainDist = 28 + Math.random() * 5;
      const x = (gridSize / 2) + Math.cos(angle) * mountainDist;
      const z = (gridSize / 2) + Math.sin(angle) * mountainDist;
      const size = 6 + Math.random() * 4;
      const mountain = createMountain(x, z, size);
      scene.add(mountain);
    }

    // Add snow to scene
    const snow = createSnowParticles();
    scene.add(snow);

    initializeGrid(scene);

    const animate = () => {
      requestAnimationFrame(animate);
      if (goalMarkerRef.current) {
        goalMarkerRef.current.rotation.y += 0.02;
      }
      
      // Animate snow
      const snowflakes = snow.userData.snowflakes;
      
      snowflakes.forEach(flake => {
        flake.position.x += flake.userData.velocity.x;
        flake.position.y += flake.userData.velocity.y;
        flake.position.z += flake.userData.velocity.z;
        
        flake.rotation.x += flake.userData.rotation.x;
        flake.rotation.y += flake.userData.rotation.y;
        flake.rotation.z += flake.userData.rotation.z;
        
        // Recycle snowflake when it falls below ground
        if (flake.position.y < -5) {
          flake.position.y = 40 + Math.random() * 5;
          flake.position.x = (Math.random() - 0.5) * 60;
          flake.position.z = (Math.random() - 0.5) * 60;
        }
      });
      
      renderer.render(scene, camera);
    };
    animate();

    const handleMouseDown = (e) => {
      console.log('[mousedown] target:', e.target.tagName, 'button:', e.button);
      if (e.button === 0) {
        isDraggingRef.current = true;
        handleCellClick(e);
      } else if (e.button === 2) {
        isRotatingRef.current = true;
        previousMouseRef.current = { x: e.clientX, y: e.clientY };
      }
    };

    // Global mousedown listener to ensure clicks register everywhere
    const globalMouseDown = (e) => {
      if (e.button === 0 && !isRotatingRef.current) {
        isDraggingRef.current = true;
        handleCellClick(e);
      } else if (e.button === 2) {
        isRotatingRef.current = true;
        previousMouseRef.current = { x: e.clientX, y: e.clientY };
      }
    };

    const globalMouseUp = () => {
      isDraggingRef.current = false;
      isRotatingRef.current = false;
    };

    const handleMouseMove = (e) => {
      if (isDraggingRef.current && (editModeRef.current === 'wall' || editModeRef.current === 'clear')) {
        handleCellClick(e);
      }
      if (isRotatingRef.current && cameraRef.current) {
        const deltaX = e.clientX - previousMouseRef.current.x;
        const deltaY = e.clientY - previousMouseRef.current.y;
        cameraRef.current.position.x += deltaX * 0.05;
        cameraRef.current.position.z += deltaY * 0.05;
        const centerX = gridSizeRef.current / 2;
        const centerZ = gridSizeRef.current / 2;
        cameraRef.current.lookAt(centerX, 0, centerZ);
        previousMouseRef.current = { x: e.clientX, y: e.clientY };
      }
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
      isRotatingRef.current = false;
    };

    const handleWheel = (e) => {
      e.preventDefault();
      const zoomSpeed = 0.5;
      const centerX = gridSizeRef.current / 2;
      const centerZ = gridSizeRef.current / 2;
      const direction = camera.position.clone().sub(new THREE.Vector3(centerX, 0, centerZ)).normalize();
      camera.position.addScaledVector(direction, e.deltaY > 0 ? zoomSpeed : -zoomSpeed);
    };

    const handleContextMenu = (e) => {
      e.preventDefault();
    };

    const handleKeyDown = (e) => {
      const key = e.key.toLowerCase();
      if (key === 's') {
        setEditMode('start');
        console.log('[key] switched to START mode');
      } else if (key === 'g') {
        setEditMode('goal');
        console.log('[key] switched to GOAL mode');
      } else if (key === 'w') {
        setEditMode('wall');
        console.log('[key] switched to WALL mode');
      } else if (key === 'c') {
        setEditMode('clear');
        console.log('[key] switched to CLEAR mode');
      }
    };

    renderer.domElement.addEventListener('mousedown', handleMouseDown);
    renderer.domElement.addEventListener('mousemove', handleMouseMove);
    renderer.domElement.addEventListener('mouseup', handleMouseUp);
    renderer.domElement.addEventListener('wheel', handleWheel);
    renderer.domElement.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);
    // Global listener to ensure clicks always reach handlers
    window.addEventListener('mousedown', globalMouseDown, true);
    window.addEventListener('mouseup', globalMouseUp, true);

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', globalMouseDown, true);
      window.removeEventListener('mouseup', globalMouseUp, true);
      renderer.domElement.removeEventListener('mousedown', handleMouseDown);
      renderer.domElement.removeEventListener('mousemove', handleMouseMove);
      renderer.domElement.removeEventListener('mouseup', handleMouseUp);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      renderer.domElement.removeEventListener('contextmenu', handleContextMenu);
      mountRef.current?.removeChild(renderer.domElement);
    };
  }, []);

  useEffect(() => {
    if (sceneRef.current && gridSize) {
      clearGrid();
      initializeGrid(sceneRef.current);
      startPosRef.current = [1, 1];
      goalPosRef.current = [gridSize - 2, gridSize - 2];
      updateMarkers();
      if (cameraRef.current) {
        cameraRef.current.position.set(gridSize / 2, 20, 5);
        cameraRef.current.lookAt(gridSize / 2, 0, gridSize / 2);
      }
    }
  }, [gridSize]);

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', position: 'relative' }}>
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
      
      <div style={{ position: 'absolute', left: 20, top: 20, bottom: 20, width: 300, display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
        <div style={{ background: 'rgba(20, 30, 48, 0.9)', borderRadius: 12, padding: 20 }}>
          <h3 style={{ color: '#64ffda', marginBottom: 15, fontSize: 18 }}>Algorithm</h3>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => setAlgorithm('dijkstra')} style={{flex: 1, padding: 10, border: 'none', borderRadius: 8, background: algorithm === 'dijkstra' ? '#10b981' : '#1e2a3a', color: 'white', cursor: 'pointer', fontWeight: algorithm === 'dijkstra' ? 'bold' : 'normal'}}>Dijkstra</button>
            <button onClick={() => setAlgorithm('astar')} style={{flex: 1, padding: 10, border: 'none', borderRadius: 8, background: algorithm === 'astar' ? '#10b981' : '#1e2a3a', color: 'white', cursor: 'pointer', fontWeight: algorithm === 'astar' ? 'bold' : 'normal'}}>A* Search</button>
          </div>
        </div>

        <div style={{ background: 'rgba(20, 30, 48, 0.9)', borderRadius: 12, padding: 20 }}>
          <h3 style={{ color: '#64ffda', marginBottom: 15, fontSize: 16 }}>Controls</h3>
          <div style={{ display: 'flex', gap: 10, marginBottom: 15 }}>
            <button onClick={runPathfinding} disabled={isRunning} style={{flex: 1, padding: 12, border: 'none', borderRadius: 8, background: '#10b981', color: 'white', cursor: isRunning ? 'not-allowed' : 'pointer', fontWeight: 'bold', opacity: isRunning ? 0.5 : 1}}>▶ Run</button>
            <button onClick={resetVisualization} style={{flex: 1, padding: 12, border: 'none', borderRadius: 8, background: '#374151', color: 'white', cursor: 'pointer'}}>↻ Reset</button>
          </div>
          <div style={{ color: 'white', fontSize: 14, marginBottom: 8 }}>Speed: {101 - speed}ms</div>
          <input type="range" min="1" max="100" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: '100%', accentColor: '#10b981' }} />
        </div>

        <div style={{ background: 'rgba(20, 30, 48, 0.9)', borderRadius: 12, padding: 20 }}>
          <h3 style={{ color: '#64ffda', marginBottom: 15, fontSize: 16 }}>Edit Grid</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {['start', 'goal', 'wall', 'clear'].map(mode => (
              <button key={mode} onClick={() => setEditMode(mode)} style={{padding: 10, border: 'none', borderRadius: 8, background: editMode === mode ? '#3b82f6' : '#1e2a3a', color: 'white', cursor: 'pointer', textTransform: 'capitalize'}}>
                {mode === 'start' ? 'Start' : mode === 'goal' ? 'Goal' : mode === 'wall' ? 'Wall' : 'Clear'}
              </button>
            ))}
          </div>
        </div>

        <div style={{ background: 'rgba(20, 30, 48, 0.9)', borderRadius: 12, padding: 20 }}>
          <h3 style={{ color: '#64ffda', marginBottom: 15, fontSize: 16 }}>Presets</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 15 }}>
            {['empty', 'maze', 'random', 'spiral'].map(preset => (
              <button key={preset} onClick={() => loadPreset(preset)} style={{padding: 10, border: 'none', borderRadius: 8, background: '#1e2a3a', color: 'white', cursor: 'pointer', textTransform: 'capitalize'}}>{preset}</button>
            ))}
          </div>
          <div style={{ color: 'white', fontSize: 14, marginBottom: 8 }}>Grid Size: {gridSize} × {gridSize}</div>
          <input type="range" min="10" max="30" value={gridSize} onChange={(e) => setGridSize(Number(e.target.value))} style={{ width: '100%', accentColor: '#10b981' }} />
        </div>
      </div>

      <div style={{ position: 'absolute', right: 20, top: 20, background: 'rgba(20, 30, 48, 0.95)', borderRadius: 12, padding: 20, minWidth: 220, color: 'white' }}>
        <h3 style={{ color: '#64ffda', marginBottom: 12, fontSize: 16 }}>Current Run</h3>
        <div style={{ fontSize: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div><strong>Algorithm:</strong> <span style={{ color: '#10b981' }}>{algorithm === 'astar' ? 'A*' : 'Dijkstra'}</span></div>
          <div><strong>Explored:</strong> <span style={{ color: '#10b981' }}>{explored}</span></div>
          <div><strong>Path Length:</strong> <span style={{ color: '#10b981' }}>{pathLength}</span></div>
          <div><strong>Status:</strong> <span style={{ color: '#10b981' }}>{status}</span></div>
        </div>
      </div>

      <div style={{ position: 'absolute', right: 20, bottom: 100, background: 'rgba(20, 30, 48, 0.95)', borderRadius: 12, padding: 20, minWidth: 220, color: 'white' }}>
        <h3 style={{ color: '#64ffda', marginBottom: 12, fontSize: 16 }}>Legend</h3>
        <div style={{ fontSize: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><div style={{ width: 20, height: 20, background: '#b19cd9', borderRadius: 4 }}></div><span>Start (Robot)</span></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><div style={{ width: 20, height: 20, background: '#ffd700', borderRadius: 4 }}></div><span>Goal (Coin)</span></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><div style={{ width: 20, height: 20, background: '#654321', borderRadius: 4 }}></div><span>Obstacle</span></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><div style={{ width: 20, height: 20, background: '#60a5fa', borderRadius: 4 }}></div><span>Explored</span></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><div style={{ width: 20, height: 20, background: '#fbbf24', borderRadius: 4 }}></div><span>Path</span></div>
        </div>
      </div>

      <div style={{ position: 'absolute', bottom: 30, left: '50%', transform: 'translateX(-50%)', background: 'rgba(20, 30, 48, 0.8)', borderRadius: 8, padding: '10px 30px', color: 'rgba(255, 255, 255, 0.7)', fontSize: 12, textAlign: 'center' }}>
        Click cells to toggle obstacles | Use controls to run pathfinding | Right-click drag to rotate camera | Scroll to zoom
      </div>
    </div>
  );
};

export default PathfindingSimulator;
