// some globals
var gl;
var program;

var volcanoBuffer;
var smokeBuffer;
var embersBuffer;

var volcanoVertices = [];
var smokePoints = [];
var currFrameLoc;

// size of the world coordinates
var worldCoords = [800, 800, 800];

var worldToNDCMatrix =   [[1.0/worldCoords[0], 0.0, 0.0, 0.0],
						  [0.0, 1.0/worldCoords[1], 0.0, 0.0],
						  [0.0, 0.0, 1.0/worldCoords[2], 0.0],
						  [0.0, 0.0, 0.0, 1.0]]; // World to NDC Matrix
worldToNDCMatrix.matrix = true; // World Matrix
var viewMatrix = mat4();
var modelToWorldMatrix = [[1.0, 0.0, 0.0, 0.0],
						  [0.0, 1.0, 0.0, 0.0],
						  [0.0, 0.0, 1.0, 0.0],
						  [0.0, 0.0, 0.0, 1.0]]; // Model Matrix
modelToWorldMatrix.matrix = true;
var translateMatrix = mat4();
var rotateMatrix = mat4();

var currentlyErupting = false;

var numSmokePoints = 0;
var numSmokePointsPerFrame = 3;
var smokeVelocity = 7;
var smokeSpread = 10;

var numEmbersPoints = 0;
var numEmbersPointsPerFrame = 3;
var embersVelocity = 10;
var embersSpread = 30;

// Camera variables
var lookAtPoint = [0, 0, 0];
var upPoint = [0, 1, 0];
var cameraRadius = 5;
var horizAngle = 0;
var vertAngle = Math.PI / 2;
var isDragging = false;
var lastCameraX, lastCameraY;
var orbitSpeed = 0.005;

// GL program starts after the HTML page is loaded
window.onload = function init() {
	// get the canvas handle from the document's DOM
    let canvas = document.getElementById("gl-canvas");
    
	// initialize webgl
	gl = initWebGL(canvas)

	// Enable depth testing
	gl.enable(gl.DEPTH_TEST);

	// check for errors
    if ( !gl ) { 
		alert( "WebGL isn't available" ); 
	}

	// Event listener for the eruption button
	const startVolcanoButton = document.getElementById("Toggle_Volcano");
	startVolcanoButton.addEventListener("click", (e) => {
		if (currentlyErupting) {
			currentlyErupting = false;
		} else {
			currentlyErupting = true;
		}
	});

	canvas.addEventListener('mousedown', e => {
		// If mouse pressed, update mouse positions and set dragging to true.
		isDragging = true;
		lastCameraX = e.clientX;
		lastCameraY = e.clientY;
	});

	canvas.addEventListener('mouseup', () => {
		// If mouse released, set dragging to false.
		isDragging = false;
	});

	canvas.addEventListener('mousemove', e => {
		// If mouse being moved, update camera variables
		if (!isDragging) return;

		// calculate the change in mouse position
		let deltaX = e.clientX - lastCameraX;
		let deltaY = e.clientY - lastCameraY;

		// Update the camera angles
		horizAngle -= deltaX * orbitSpeed;
		vertAngle += deltaY * orbitSpeed;
		// clamp the camera to prevent it from flipping over the top of bottom
		vertAngle = Math.max(0.1, Math.min(Math.PI - 0.1, vertAngle));

		// Save the mouse positions for use in the next frame
		lastCameraX = e.clientX;
		lastCameraY = e.clientY;
	});

	// ------------------------- Smoke Sliders -----------------------------------------------
	// smoke amount slider
	let smokeAmountSlider = document.getElementById("smokeAmountSlider");
	let smokeAmountSliderValueDisplay = this.document.getElementById("smokeAmountValue");
	smokeAmountSliderValueDisplay.innerHTML = smokeAmountSlider.value;
	smokeAmountSlider.oninput = function() {
		smokeAmountSliderValueDisplay.innerHTML = this.value;
		numSmokePointsPerFrame = parseFloat(this.value);
	}
	// smoke velocity slider
	let smokeVelocitySlider = document.getElementById("smokeVelocitySlider");
	let smokeVelocitySliderValueDisplay = this.document.getElementById("smokeVelocityValue");
	smokeVelocitySliderValueDisplay.innerHTML = smokeVelocitySlider.value;
	smokeVelocitySlider.oninput = function() {
		smokeVelocitySliderValueDisplay.innerHTML = this.value;
		smokeVelocity = parseFloat(this.value);
	}
	// smoke spread slider
	let smokeSpreadSlider = document.getElementById("smokeSpreadSlider");
	let smokeSpreadSliderValueDisplay = this.document.getElementById("smokeSpreadValue");
	smokeSpreadSliderValueDisplay.innerHTML = smokeSpreadSlider.value;
	smokeSpreadSlider.oninput = function() {
		smokeSpreadSliderValueDisplay.innerHTML = this.value;
		smokeSpread = parseFloat(this.value);
	}

	// ------------------------- Embers Sliders -----------------------------------------------
	// embers amount slider
	let embersAmountSlider = document.getElementById("embersAmountSlider");
	let embersAmountSliderValueDisplay = this.document.getElementById("embersAmountValue");
	embersAmountSliderValueDisplay.innerHTML = embersAmountSlider.value;
	embersAmountSlider.oninput = function() {
		embersAmountSliderValueDisplay.innerHTML = this.value;
		numEmbersPointsPerFrame = parseFloat(this.value);
	}
	// embers velocity slider
	let embersVelocitySlider = document.getElementById("embersVelocitySlider");
	let embersVelocitySliderValueDisplay = this.document.getElementById("embersVelocityValue");
	embersVelocitySliderValueDisplay.innerHTML = embersVelocitySlider.value;
	embersVelocitySlider.oninput = function() {
		embersVelocitySliderValueDisplay.innerHTML = this.value;
		embersVelocity = parseFloat(this.value);
	}
	// embers spread slider
	let embersSpreadSlider = document.getElementById("embersSpreadSlider");
	let embersSpreadSliderValueDisplay = this.document.getElementById("embersSpreadValue");
	embersSpreadSliderValueDisplay.innerHTML = embersSpreadSlider.value;
	embersSpreadSlider.oninput = function() {
		embersSpreadSliderValueDisplay.innerHTML = this.value;
		embersSpread = parseFloat(this.value);
	}

    // specify viewing surface geometry to display your drawings
    gl.viewport(0, 0, canvas.width, canvas.height);

	// clear the display with a background color 
    gl.clearColor(0.5, 0.5, 0.5, 1.0);

    // Initialize and load shaders from html file
    program = initShaders(gl, "vertex-shader", "fragment-shader");

	// make this the current shader program
    gl.useProgram( program );

	// Get uniform locations for transformation matrices
	worldToNDCMatrixLoc = gl.getUniformLocation(program, "worldToNDCMatrix");
	viewMatrixLoc = gl.getUniformLocation(program, "viewMatrix");
	modelToWorldMatrixLoc = gl.getUniformLocation(program, "modelToWorldMatrix");
	translateMatrixLoc = gl.getUniformLocation(program, "translateMatrix");
	rotateMatrixLoc = gl.getUniformLocation(program, "rotateMatrix");

	currFrameLoc = gl.getUniformLocation(program, "currentFrame");

	// create a vertex buffers
    volcanoBuffer = gl.createBuffer();
	smokeBuffer = gl.createBuffer();
	embersBuffer = gl.createBuffer();

	// get the volcano_vertices to generate a square shape. set the scale to match the size of the world
	makeVolcano(center = [0.0, 0.0, 0.0], scale = 400);

	// buffer calls to send vertex data to the shader
	updateBuffers();

	// render the square
    render();
};


function makeVolcano(center, scale) {

	let volcanoColor = [.6, .3, .0, 1];

	//                      X,        Y,  Z,  W,  startFrame, velocityx, y, z,  acceleration, color
	let bottomLeftFront =  [center[0] - (scale),     center[1] - (scale), scale,     1, 0, 0, 0, 0, 0, volcanoColor[0]+0.2, volcanoColor[1]+0.2, volcanoColor[2]+0.2, volcanoColor[3]];
	let bottomRightFront = [center[0] + (scale),     center[1] - (scale), scale,     1, 0, 0, 0, 0, 0, volcanoColor[0]+0.2, volcanoColor[1]+0.2, volcanoColor[2]+0.2, volcanoColor[3]];
	let topLeftFront =     [center[0] - (scale*0.2), center[1],           scale*0.2, 1, 0, 0, 0, 0, 0, volcanoColor[0], volcanoColor[1], volcanoColor[2], volcanoColor[3]];
	let topRightFront =    [center[0] + (scale*0.2), center[1],           scale*0.2, 1, 0, 0, 0, 0, 0, volcanoColor[0], volcanoColor[1], volcanoColor[2], volcanoColor[3]];

	let bottomLeftBack =  [center[0] - (scale),     center[1] - (scale), -scale,     1, 0, 0, 0, 0, 0, volcanoColor[0]+0.2, volcanoColor[1]+0.2, volcanoColor[2]+0.2, volcanoColor[3]];
	let bottomRightBack = [center[0] + (scale),     center[1] - (scale), -scale,     1, 0, 0, 0, 0, 0, volcanoColor[0]+0.2, volcanoColor[1]+0.2, volcanoColor[2]+0.2, volcanoColor[3]];
	let topLeftBack =     [center[0] - (scale*0.2), center[1],           -scale*0.2, 1, 0, 0, 0, 0, 0, volcanoColor[0], volcanoColor[1], volcanoColor[2], volcanoColor[3]];
	let topRightBack =    [center[0] + (scale*0.2), center[1],           -scale*0.2, 1, 0, 0, 0, 0, 0, volcanoColor[0], volcanoColor[1], volcanoColor[2], volcanoColor[3]];

	// Front
	volcanoVertices.push(bottomLeftFront)
	volcanoVertices.push(topLeftFront)
	volcanoVertices.push(topRightFront)

	volcanoVertices.push(topRightFront)
	volcanoVertices.push(bottomRightFront)
	volcanoVertices.push(bottomLeftFront)

	// Back
	volcanoVertices.push(bottomLeftBack)
	volcanoVertices.push(topLeftBack)
	volcanoVertices.push(topRightBack)

	volcanoVertices.push(topRightBack)
	volcanoVertices.push(bottomRightBack)
	volcanoVertices.push(bottomLeftBack)

	// Left
	volcanoVertices.push(topLeftFront)
	volcanoVertices.push(topLeftBack)
	volcanoVertices.push(bottomLeftFront)

	volcanoVertices.push(bottomLeftFront)
	volcanoVertices.push(bottomLeftBack)
	volcanoVertices.push(topLeftBack)

	// Right
	volcanoVertices.push(topRightFront)
	volcanoVertices.push(topRightBack)
	volcanoVertices.push(bottomRightFront)

	volcanoVertices.push(bottomRightFront)
	volcanoVertices.push(bottomRightBack)
	volcanoVertices.push(topRightBack)
}

function updateBuffers() {
	// Transfer's buffer data to GPU

	// Volcano vertices
    gl.bindBuffer(gl.ARRAY_BUFFER, volcanoBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(volcanoVertices), gl.STATIC_DRAW);

	// Smoke points
	gl.bindBuffer(gl.ARRAY_BUFFER, smokeBuffer);
	// Set size for the buffer
	gl.bufferData(gl.ARRAY_BUFFER, 500000, gl.STATIC_DRAW);

	// Embers points
	gl.bindBuffer(gl.ARRAY_BUFFER, embersBuffer);
	// Set size for the buffer
	gl.bufferData(gl.ARRAY_BUFFER, 500000, gl.STATIC_DRAW);
}

function calculateCamera(cameraPos, lookAtPos, upPoint) {
	// Calculate the view matrix needed to transform the world to camera space

  	// Calculate forward (z axis)
    let forward = normalize([
        cameraPos[0] - lookAtPos[0],
        cameraPos[1] - lookAtPos[1],
        cameraPos[2] - lookAtPos[2]
    ]);

    // Calculate right (x axis)
    let right = normalize(cross_product(upPoint, forward));

    // Calculate up (y axis)
    let up = cross_product(forward, right);

    // Create rotation part of view matrix
    let viewMatrix = [
        [right[0],   up[0],   forward[0],   -dot_product(right, cameraPos)],
        [right[1],   up[1],   forward[1],   -dot_product(up, cameraPos)],
        [right[2],   up[2],   forward[2],   -dot_product(forward, cameraPos)],
        [0,          0,       0,            1]
    ];

    viewMatrix.matrix = true;
    return viewMatrix;
}


var currentFrame = 0;

// this is the render loop
function render() {
	// clear the display with the background color
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

	currentFrame += 1

	// Calculate the camera position
	let cameraPos = [
		lookAtPoint[0] + cameraRadius * Math.sin(vertAngle) * Math.sin(horizAngle),
		lookAtPoint[1] + cameraRadius * Math.cos(vertAngle),
		lookAtPoint[2] + cameraRadius * Math.sin(vertAngle) * Math.cos(horizAngle)
	];

	// camera/view transformation
	viewMatrix = calculateCamera(cameraPos, lookAtPoint, upPoint);
	// send to shader
	gl.uniformMatrix4fv(viewMatrixLoc, false, flatten(viewMatrix));


	// Update the current frame number in the shader
	gl.uniform1i(currFrameLoc, currentFrame)

	let vPosition = gl.getAttribLocation(program, "vPosition");
	let vStartFrame = gl.getAttribLocation(program, "vStartFrame");
	let vVelocity = gl.getAttribLocation(program, "vVelocity");
	let vAcceleration = gl.getAttribLocation(program, "vAcceleration");
	let vColor = gl.getAttribLocation(program, "vColor");

	// ------------ Draw Volcano -----------------------------------------
	// bind the buffer for the volcano vertices
	gl.bindBuffer(gl.ARRAY_BUFFER, volcanoBuffer);

	//                  index, size, type, normalized, stride, offset
	gl.vertexAttribPointer(vPosition,     4, gl.FLOAT, false, 52, 0);
	gl.vertexAttribPointer(vStartFrame,   1, gl.FLOAT, false, 52, 16);
	gl.vertexAttribPointer(vVelocity,     3, gl.FLOAT, false, 52, 20);
	gl.vertexAttribPointer(vAcceleration, 1, gl.FLOAT, false, 52, 32);
	gl.vertexAttribPointer(vColor,        4, gl.FLOAT, false, 52, 36);

	gl.enableVertexAttribArray(vPosition);
	gl.enableVertexAttribArray(vStartFrame);
	gl.enableVertexAttribArray(vVelocity);
	gl.enableVertexAttribArray(vAcceleration);
	gl.enableVertexAttribArray(vColor);

	// send matrices
	gl.uniformMatrix4fv(worldToNDCMatrixLoc, false, flatten(worldToNDCMatrix));
	gl.uniformMatrix4fv(modelToWorldMatrixLoc, false, flatten(modelToWorldMatrix));
	gl.uniformMatrix4fv(translateMatrixLoc, false, flatten(translateMatrix));
	gl.uniformMatrix4fv(rotateMatrixLoc, false, flatten(rotateMatrix));

	// draw the square as a triangle strip
	gl.drawArrays(gl.TRIANGLES, 0, 24);


	// ------------ Draw Smoke -----------------------------------------
	// bind the buffer for the smoke points
	gl.bindBuffer(gl.ARRAY_BUFFER, smokeBuffer);

	if (currentlyErupting) {
		// Interate for the number of points that are to be added each frame
		for (let i=0; i < numSmokePointsPerFrame; i++) {
			let randomXPos = Math.random() * 200 - 100;
			let randomZPos = Math.random() * 200 - 100;
			let velocityX = (Math.random() * smokeSpread) - (smokeSpread / 2);
			let velocityY = (Math.random() + 1) * smokeVelocity;
			let velocityZ = (Math.random() * smokeSpread) - (smokeSpread / 2);

			let randColor = Math.random() + 0.5

			let colorR = randColor
			let colorG = randColor
			let colorB = randColor
			let colorA = 1

			//                  X,         Y,     Z,      W,  startFrame,     velocity,                acceleration,     color
			let pointToAdd = [[randomXPos, 0, randomZPos, 1, currentFrame, velocityX, velocityY, velocityZ, 0, colorR, colorG, colorB, colorA]];
			numSmokePoints += 1;

			//                      13 floats, 4 bytes each
			offset = (numSmokePoints - 1) * 13 * 4;

			gl.bufferSubData(gl.ARRAY_BUFFER, offset, flatten(pointToAdd));
		}
	}

	//                  index, size, type, normalized, stride, offset
	gl.vertexAttribPointer(vPosition,     4, gl.FLOAT, false, 52, 0);
	gl.vertexAttribPointer(vStartFrame,   1, gl.FLOAT, false, 52, 16);
	gl.vertexAttribPointer(vVelocity,     3, gl.FLOAT, false, 52, 20);
	gl.vertexAttribPointer(vAcceleration, 1, gl.FLOAT, false, 52, 32);
	gl.vertexAttribPointer(vColor,        4, gl.FLOAT, false, 52, 36);

	gl.enableVertexAttribArray(vPosition);
	gl.enableVertexAttribArray(vStartFrame);
	gl.enableVertexAttribArray(vVelocity);
	gl.enableVertexAttribArray(vAcceleration);
	gl.enableVertexAttribArray(vColor);

	// draw the vertices as points
	gl.drawArrays(gl.POINTS, 0, numSmokePoints);



	// ------------ Draw Embers -----------------------------------------
	// bind the buffer for the embers points
	gl.bindBuffer(gl.ARRAY_BUFFER, embersBuffer);

	if (currentlyErupting) {
		// Interate for the number of points that are to be added each frame
		for (let i=0; i < numEmbersPointsPerFrame; i++) {
			let randomXPos = Math.random() * 200 - 100;
			let randomZPos = Math.random() * 200 - 100;

			let velocityX = (Math.random() * embersSpread) - (embersSpread / 2);
			let velocityY = (Math.random() + 2) * embersVelocity;
			let velocityZ = (Math.random() * embersSpread) - (embersSpread / 2);

			let colorR = Math.random() + 0.5
			let colorG = Math.random() - 0.5
			let colorB = 0
			let colorA = 1

			let acceleration = -1;

			//                  X,        Y,      Z,      W,  startFrame,     velocity,                acceleration,            color
			let pointToAdd = [[randomXPos, 0, randomZPos, 1, currentFrame, velocityX, velocityY, velocityZ, acceleration, colorR, colorG, colorB, colorA]];
			numEmbersPoints += 1;

			//                      13 floats, 4 bytes each
			offset = (numEmbersPoints - 1) * 13 * 4;

			gl.bufferSubData(gl.ARRAY_BUFFER, offset, flatten(pointToAdd));
		}
		
	}

	//                  index, size, type, normalized, stride, offset
	gl.vertexAttribPointer(vPosition,     4, gl.FLOAT, false, 52, 0);
	gl.vertexAttribPointer(vStartFrame,   1, gl.FLOAT, false, 52, 16);
	gl.vertexAttribPointer(vVelocity,     3, gl.FLOAT, false, 52, 20);
	gl.vertexAttribPointer(vAcceleration, 1, gl.FLOAT, false, 52, 32);
	gl.vertexAttribPointer(vColor,        4, gl.FLOAT, false, 52, 36);

	gl.enableVertexAttribArray(vPosition);
	gl.enableVertexAttribArray(vStartFrame);
	gl.enableVertexAttribArray(vVelocity);
	gl.enableVertexAttribArray(vAcceleration);
	gl.enableVertexAttribArray(vColor);

	// draw the vertices as points
	gl.drawArrays(gl.POINTS, 0, numEmbersPoints);



	// render with specified delay
	let delay = 100;   // in ms
	setTimeout(
		function (){requestAnimFrame(render);}, delay
    );
}
