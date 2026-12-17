// Visible artwork bounds measured offline; no canvas pixel reads at runtime.
window.SlimeFoodGroundBounds = Object.freeze({"watermelon":[1254,1254,186,29,1054,1219],"bigBurger":[1254,1254,27,84,1222,1180],"mochi":[1254,1254,6,129,1249,1131],"hotDog":[1254,1254,156,52,1151,1173],"flamingPopcorn":[1254,1254,116,102,1154,1139],"lavaDessert":[1254,1254,39,83,1215,1163],"absoluteZero":[1254,1254,280,74,1079,1180],"doublePopsicle":[1254,1254,85,80,1170,1175],"lollipops":[1254,1254,31,56,1230,1189],"antiGravityBun":[1254,1254,81,86,1172,1171],"cometCola":[1254,1254,23,159,1231,1111],"pocketGalaxy":[1254,1254,48,107,1206,1156],"nanoChip":[608,405,6,8,602,396],"nanoCore":[608,608,6,87,601,576],"nanoModule":[608,608,101,8,525,578],"telekinesisStone":[1254,1254,83,223,1204,1056],"telekinesisShard":[1254,1254,79,140,1175,1113],"telekinesisCore":[1254,1254,222,83,1030,1147],"cloneDrop":[1254,1254,73,113,1191,1142],"cloneJelly":[1254,1254,34,46,1222,1204],"cloneSeed":[1254,1254,206,46,1045,1210],"phantomMist":[1254,1254,192,60,1056,1174],"phantomDrop":[1254,1254,41,43,1213,1187],"phantomEssence":[1254,1254,62,43,1193,1206],"glitchPixel":[1254,1254,51,98,1207,1156],"glitchByte":[1254,1254,20,173,1237,1109],"glitchCore":[1254,1254,238,53,1143,1190],"fuseCoals":[512,512,56,88,454,427],"volcanicShake":[512,512,102,18,407,487],"chocolateBoom":[512,512,13,29,500,483],"infinityDaifuku":[512,512,41,75,471,447],"infinityDaifukuDuo":[512,512,26,44,482,465],"infinityDaifukuTrio":[512,512,50,61,459,457],"anomalyCore1":[120,120,5,5,115,115],"anomalyCore2":[120,120,5,5,115,115],"anomalyCore3":[120,120,5,5,115,115]});

// Relative serving sizes, independent of bitmap padding. Preserve the
// approved Techno, Psionics and Spores at their existing visual scale.
(() => {
  const serving = Object.freeze({
    watermelon:.89, bigBurger:.83, mochi:.78,
    hotDog:.87, flamingPopcorn:.90, lavaDessert:.85,
    absoluteZero:.88, doublePopsicle:.89, lollipops:.89,
    infinityDaifuku:.73, infinityDaifukuDuo:.80, infinityDaifukuTrio:.82,
    anomalyCore1:.68, anomalyCore2:.68, anomalyCore3:.68
  });
  window.SlimeDishPlacement=Object.freeze({scale:id=>serving[id]||1});
})();
