window.PathSense = window.PathSense || {};

PathSense.detector = {

  model: null,

  video: document.getElementById("video"),

  frameWidth: 0,

  frameHeight: 0,

  _frameCallback: null,

  _running: false,



  async init() {


    try {


      const stream =
      await navigator.mediaDevices.getUserMedia({

        video: true,

        audio: false

      });



      this.video.srcObject = stream;



      await new Promise(resolve => {


        this.video.onloadedmetadata = () => {


          this.frameWidth =
          this.video.videoWidth;


          this.frameHeight =
          this.video.videoHeight;


          resolve();


        };


      });



      console.log(
        "Camera ready:",
        this.frameWidth,
        this.frameHeight
      );



      document.getElementById("caption")
      .textContent =
      "Loading AI model...";



      this.model =
      await cocoSsd.load();



      console.log(
        "AI Model Loaded"
      );



      document.getElementById("caption")
      .textContent =
      "Ready";
      PathSense.home.speak(
  "Welcome to PathSense AI. Walking mode activated."
);



      this._running = true;


      this._loop();


    }



    catch(error){


      console.error(
        "Camera Error:",
        error
      );



      document.getElementById("caption")
      .textContent =
      "Camera permission denied or camera unavailable";


    }


  },






  async _loop(){


    if(!this._running)
    return;



    const results =
    await this.model.detect(
      this.video
    );



    const detections =
    results

    .filter(d =>
      d.score >= 0.5
    )

    .map(d => ({


      label: d.class,


      confidence: d.score,


      box:[


        d.bbox[0] /
        this.frameWidth,


        d.bbox[1] /
        this.frameHeight,


        d.bbox[2] /
        this.frameWidth,


        d.bbox[3] /
        this.frameHeight


      ]


    }));





    if(this._frameCallback){


      this._frameCallback(

        detections,

        {

          width:this.frameWidth,

          height:this.frameHeight

        }

      );


    }




    requestAnimationFrame(
      () => this._loop()
    );


  },







  onFrame(callback){


    this._frameCallback =
    callback;


  }

};