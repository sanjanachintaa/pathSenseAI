window.PathSense = window.PathSense || {};

PathSense.corridor = {

  config: {

    centerX: 0.5,

    widthFraction: 0.4,

    nearThreshold: 0.5,

    midThreshold: 0.25,

    cooldownMs: 4000

  },


  lastSpokenAt: 0,

  lastMessage: "",

  lastObject: "",

  lastDistance: "",



  evaluate(detections, frameInfo) {


    const {
      centerX,
      widthFraction,
      nearThreshold,
      midThreshold
    } = this.config;



    const corridorLeft =
      centerX - widthFraction / 2;


    const corridorRight =
      centerX + widthFraction / 2;




    const inCorridor =
    detections.filter(d => {


      const [x,,w] = d.box;


      return (
        x + w > corridorLeft &&
        x < corridorRight
      );


    });




    if(inCorridor.length === 0){

      return {
        alert:false
      };

    }





    const priority = [

      "person",
      "car",
      "truck",
      "bus",
      "bicycle",
      "motorcycle",
      "chair",
      "dog",
      "backpack"

    ];



    inCorridor.sort((a,b)=>{


      return (
        priority.indexOf(a.label) -
        priority.indexOf(b.label)
      );


    });





    const closest =
    inCorridor[0];



    const height =
    closest.box[3];





    // Position calculation

    const objectCenter =
    closest.box[0] +
    closest.box[2]/2;



    let position =
    "ahead";


    let action =
    "Slow down";




    if(objectCenter < 0.35){

      position =
      "on your left";

      action =
      "Move right";

    }

    else if(objectCenter > 0.65){


      position =
      "on your right";

      action =
      "Move left";

    }






    // Distance estimation

    let distance;



    if(height >= nearThreshold){

      distance =
      "very close";

    }

    else if(height >= midThreshold){

      distance =
      "about 2 meters";

    }

    else{

      distance =
      "far";

    }





    let message;



    if(distance === "very close"){


      message =
      `Stop. ${capitalize(closest.label)} ${position}. ${action}.`;

    }

    else{


      message =
      `${capitalize(closest.label)} ${position}, ${distance}. ${action}.`;

    }





    return {


      alert:true,

      message,

      object:closest.label,

      position,

      distance,

      action

    };


  },







  speak(decision){


    const caption =
    document.getElementById("caption");



    if(!decision.alert){


      caption.textContent =
      "Path clear";


      this.lastObject = "";

      return;

    }





    caption.textContent =
    decision.message;





    const now =
    Date.now();




    const sameObject =
    decision.object === this.lastObject;



    const sameDistance =
    decision.distance === this.lastDistance;



    const cooldown =
    now - this.lastSpokenAt <
    this.config.cooldownMs;





    // Ignore repeated same warning

    if(
      sameObject &&
      sameDistance &&
      cooldown
    ){

      return;

    }







    const utterance =
    new SpeechSynthesisUtterance(
      decision.message
    );



    utterance.rate = 1.05;



    utterance.lang =
    localStorage.getItem("language")
    || "en-US";



    speechSynthesis.cancel();


    speechSynthesis.speak(
      utterance
    );




    this.lastSpokenAt =
    now;


    this.lastObject =
    decision.object;


    this.lastDistance =
    decision.distance;


    this.lastMessage =
    decision.message;


  },








  drawCorridorZone(ctx, frameInfo){


    const {
      centerX,
      widthFraction
    } = this.config;



    const canvas =
    ctx.canvas;



    const leftX =
    (centerX - widthFraction/2)
    *
    canvas.width;



    const rightX =
    (centerX + widthFraction/2)
    *
    canvas.width;




    ctx.strokeStyle =
    "rgba(0,200,255,0.6)";


    ctx.lineWidth = 3;


    ctx.setLineDash([8,6]);




    ctx.beginPath();

    ctx.moveTo(leftX,0);

    ctx.lineTo(leftX,canvas.height);

    ctx.stroke();




    ctx.beginPath();

    ctx.moveTo(rightX,0);

    ctx.lineTo(rightX,canvas.height);

    ctx.stroke();



    ctx.setLineDash([]);

  }


};





function capitalize(str){

  return str.charAt(0).toUpperCase()
  +
  str.slice(1);

}