'use strict';
const ACTIONS = {
  idle:['Breathe',0], wag:['Wag tail',2900], bark:['Bark',1355],
  yawn:['Yawn',3555], sleep:['Nap',11000], eat:['Eat a treat',3505],
  sniff:['Sniff',3735], tilt:['Tilt head',2485], stretch:['Stretch',3985],
  shake:['Shake off',1995], play:['Play bow',2695], zoom:['Zoomies',2665],
  love:['Pet me',2985], alert:['Perk up',2215]
};
const PHOTO_ACTIONS=Object.freeze(["yawn", "bark", "eat", "sniff", "tilt", "alert", "stretch", "play", "shake", "zoom", "love"]);
if(typeof module !== 'undefined') module.exports=ACTIONS;
