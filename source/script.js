document.addEventListener('DOMContentLoaded', () => {
    /* =========================================
       1. UI TABS NAVIGATION LOGIC
    ========================================= */
    const tabBtns = document.querySelectorAll('.tab-btn');
    const sections = document.querySelectorAll('.section');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            sections.forEach(s => s.classList.remove('active'));

            btn.classList.add('active');
            const targetId = btn.getAttribute('data-target');
            document.getElementById(targetId).classList.add('active');

            if (targetId !== 'scan-sec' && stream) {
                stopCamera();
            }
        });
    });

    /* =========================================
       2. LINK TO QR (GENERATION) LOGIC
    ========================================= */
    const urlInput = document.getElementById('url-input');
    const generateBtn = document.getElementById('generate-btn');
    const qrDisplay = document.getElementById('qr-display');
    const downloadBtn = document.getElementById('download-btn');

    let qrCodeInstance = null;

    generateBtn.addEventListener('click', () => {
        const url = urlInput.value.trim();
        if (!url) {
            alert('Please enter a valid URL');
            return;
        }

        qrDisplay.innerHTML = '';
        downloadBtn.classList.add('hidden');

        qrCodeInstance = new QRCode(qrDisplay, {
            text: url,
            width: 256,
            height: 256,
            colorDark: "#000000",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });

        setTimeout(() => {
            downloadBtn.classList.remove('hidden');
        }, 300);
    });

    downloadBtn.addEventListener('click', () => {
        const qrCanvas = qrDisplay.querySelector('canvas');
        const qrImage = qrDisplay.querySelector('img');
        let imageSrc = '';

        if (qrCanvas) {
            imageSrc = qrCanvas.toDataURL("image/png");
        } else if (qrImage && qrImage.src) {
            imageSrc = qrImage.src;
        }

        if (imageSrc) {
            const link = document.createElement('a');
            link.href = imageSrc;
            link.download = 'qrcode.png';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    });

    /* =========================================
       3. QR TO LINK (SCANNER) LOGIC
    ========================================= */
    const fileUpload = document.getElementById('file-upload');
    const cameraBtn = document.getElementById('camera-btn');
    const videoContainer = document.getElementById('video-container');
    const videoElement = document.getElementById('camera-stream');
    const stopCameraBtn = document.getElementById('stop-camera-btn');
    const canvasElement = document.getElementById('qr-canvas');
    const canvasContext = canvasElement.getContext('2d', { willReadFrequently: true });

    const scanResultDiv = document.getElementById('scan-result');
    const decodedLink = document.getElementById('decoded-link');

    let stream = null;
    let requestAnimationFrameId = null;

    const showDecodedResult = (data) => {
        const urlToLink = (!data.startsWith('http://') && !data.startsWith('https://'))
            ? 'https://' + data
            : data;

        decodedLink.href = urlToLink;
        decodedLink.textContent = data;

        scanResultDiv.classList.remove('hidden');
        stopCamera();
    };

    fileUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        scanResultDiv.classList.add('hidden');

        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                canvasElement.width = img.width;
                canvasElement.height = img.height;
                canvasContext.drawImage(img, 0, 0, img.width, img.height);

                const imageData = canvasContext.getImageData(0, 0, canvasElement.width, canvasElement.height);
                const code = jsQR(imageData.data, imageData.width, imageData.height, {
                    inversionAttempts: "dontInvert",
                });

                if (code && code.data) {
                    showDecodedResult(code.data);
                } else {
                    alert('No QR code could be found in the provided image. Please try another image.');
                }
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);

        e.target.value = '';
    });

    cameraBtn.addEventListener('click', async () => {
        scanResultDiv.classList.add('hidden');

        try {
            stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "environment" }
            });

            videoElement.srcObject = stream;
            videoElement.setAttribute("playsinline", true);
            videoElement.play();

            requestAnimationFrame(tickScan);

            videoContainer.classList.remove('hidden');
            cameraBtn.classList.add('hidden');
        } catch (err) {
            console.error("Error accessing camera:", err);
            alert("Could not access the camera. Please ensure permissions are granted.");
        }
    });

    stopCameraBtn.addEventListener('click', stopCamera);

    function stopCamera() {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            stream = null;
        }
        if (requestAnimationFrameId) {
            cancelAnimationFrame(requestAnimationFrameId);
            requestAnimationFrameId = null;
        }
        videoContainer.classList.add('hidden');
        cameraBtn.classList.remove('hidden');
    }

    function tickScan() {
        if (videoElement.readyState === videoElement.HAVE_ENOUGH_DATA) {
            // Only resize the canvas if the video dimensions change to prevent memory leaks/spikes
            if (canvasElement.width !== videoElement.videoWidth || canvasElement.height !== videoElement.videoHeight) {
                canvasElement.width = videoElement.videoWidth;
                canvasElement.height = videoElement.videoHeight;
            }

            canvasContext.drawImage(videoElement, 0, 0, canvasElement.width, canvasElement.height);

            const imageData = canvasContext.getImageData(0, 0, canvasElement.width, canvasElement.height);

            const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: "dontInvert",
            });

            if (code && code.data) {
                showDecodedResult(code.data);
                return;
            }
        }
        if (stream) {
            requestAnimationFrameId = requestAnimationFrame(tickScan);
        }
    }
});
