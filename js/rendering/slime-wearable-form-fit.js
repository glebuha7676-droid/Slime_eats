/*
 * Form-aware headwear fitting. All values measured from the real painted avatar
 * at center (380,416), radius 172. Head-top measurements include native
 * antennas/hair/flame; accessory anchors describe the actual body shoulder.
 * Old named skins are kept as well as every present elemental stage/key.
 */
(() => {
  'use strict';
  // A triangle's lower outer edge is rolled down into the shoulder, never
  // merely touching the silhouette at the inner corner.
  const baseCat = [[286,305,92,-11],[474,304,92,11]];
  const baseHeadphones = [[380,341,345],[278,274,96,-.040],[217,543,440,79],[491,468,113],false];
  const phones = (by,bw,ex,ey,ew,cx,cy,cw,mx,my,mw,behind=true,tilt=-.042) =>
    [[380,by,bw],[ex,ey,ew,tilt],[cx,760-cx,cy,cw],[mx,my,mw],behind];
  const wreath = (y=301,w=245,s=1,angle=-.030) => [380,y,w,angle,{angle,scaleY:s}];
  const deepFreeze = v => {
    if (v && typeof v === 'object' && !Object.isFrozen(v)) {
      for (const child of Object.values(v)) deepFreeze(child);
      Object.freeze(v);
    }
    return v;
  };
  const make = (headY,group,catEars=baseCat,headphones=baseHeadphones,wreathPose=wreath()) =>
    deepFreeze({headTop:(416-headY)/172,group,catEars,headphones,wreath:wreathPose});

  // Tiny early-stage recolors share their original pose; shaped stages are explicit.
  const table = {
    classic: make(244,'round'),
    fire: make(242,'round'),
    fireWarm: make(245,'round',baseCat,baseHeadphones,wreath(306,241,.93,-.025)),
    fireVolcano: make(246,'crest',[[284,307,91,-12],[476,306,91,12]],
      phones(341,346,277,278,94,216,440,78,492,468,111),wreath(309,238,.89,-.025)),
    fireUltra: make(178,'crest',[[281,299,92,-9],[479,298,92,6]],
      [[380,333,367],[272,266,95,-.065],[211,549,442,79],[499,470,113],true],wreath(315,234,.84,-.025)),
    frost: make(242,'round',baseCat,baseHeadphones,wreath(306,241,.96)),
    frostChilled: make(244,'round',baseCat,baseHeadphones,wreath(308,237,.94,-.025)),
    frostFreezing: make(240,'crest',[[294,312,88,-12],[464,313,88,9]],
      phones(344,342,281,283,91,221,444,75,488,472,110),wreath(318,235,.83,-.025)),
    frostUltra: make(227,'crest',[[286,313,92,-18],[474,312,92,18]],
      [[380,341,354],[273,274,91,-.037],[211,549,447,76],[498,473,110],true],wreath(325,228,.76,-.025)),
    electric: make(241,'round',baseCat,baseHeadphones,wreath(306,241,.96)),
    electricSparks: make(244,'round',baseCat,baseHeadphones,wreath(312,236,.87,-.020)),
    electricCharged: make(244,'crest',[[296,309,88,-12],[462,310,88,9]],
      phones(345,336,283,286,90,221,445,75,489,472,108),wreath(319,239,.83,-.005)),
    electricUltra: make(228,'crest',[[295,327,91,-18],[466,326,91,18]],
      [[380,349,340],[281,289,90,-.031],[220,540,448,75],[490,475,109],true],wreath(333,239,.74,.010)),

    // The Psi antenna tips always remain in front. Ears live below the bulbs;
    // a low open forehead wreath deliberately sits below the middle crystal.
    psionicsBudding: make(250,'antenna',[[273,328,79,-12],[489,327,79,15]],
      phones(345,337,260,305,77,220,440,73,490,468,106),wreath(330,206,.68,-.016)),
    psionicsCrowned: make(247,'antenna',[[270,340,77,-18],[486,337,77,15]],
      phones(350,334,256,315,75,221,446,73,488,472,106),wreath(344,207,.59,-.014)),
    psionicsUltra: make(231,'antenna',[[269,349,75,-19],[491,348,75,20]],
      phones(357,331,252,327,74,222,449,72,490,473,105),wreath(353,208,.51,-.012)),

    technoImplants: make(243,'plate',[[286,303,92,-12],[474,302,92,12]],
      phones(337,344,281,273,91,218,429,74,490,460,108,false),wreath(302,242,.96)),
    technoUpgraded: make(243,'plate',[[284,308,90,-12],[476,307,90,12]],
      phones(340,341,278,277,89,217,431,71,491,461,107),wreath(311,240,.92,-.025)),
    technoUltra: make(229,'plate',[[280,305,90,-12],[480,306,90,12]],
      phones(344,352,273,275,90,209,436,74,500,465,112),wreath(317,242,.85,-.025)),

    sporesStage1: make(245,'spores',[[303,281,78,-12],[456,289,78,12]],
      phones(343,342,239,319,81,214,439,72,493,466,108),wreath(306,224,.78,-.026)),
    sporesStage2: make(240,'spores',[[304,276,77,-12],[465,286,77,12]],
      phones(345,354,235,325,81,207,440,73,499,469,111),wreath(310,220,.72,-.020)),
    sporesUltra: make(216,'spores',[[254,312,78,-12],[508,315,78,12]],
      phones(346,353,252,304,78,212,443,75,496,471,111),wreath(335,224,.61,-.025)),

    anomalyBase: make(244,'anomaly',[[296,310,89,-12],[462,311,89,12]],
      phones(345,334,285,282,90,221,446,74,488,472,107,false),wreath(309,229,.93,-.024)),
    anomalyEvolved: make(244,'anomaly',[[295,309,89,-12],[465,310,89,15]],
      phones(345,335,284,282,90,221,446,74,490,472,108,false),wreath(314,231,.89,-.025)),
    anomalyAbsolute: make(244,'anomaly',[[294,310,89,-12],[466,311,89,12]],
      phones(345,337,283,283,90,220,446,75,490,472,109,false),wreath(324,235,.83,-.025)),
    infinity: make(189,'hair',[[252,332,89,-27],[504,331,89,30]],
      phones(342,344,258,263,88,222,443,72,490,470,106),wreath(321,232,.72,-.025)),

    cosmos: make(243,'round',baseCat,baseHeadphones,wreath(301,242,.96)),
    cosmosPetrifying: make(242,'stone',[[290,303,89,-9],[470,304,89,15]],
      phones(341,340,280,275,91,218,440,76,490,468,107),wreath(308,234,.86,-.025)),
    cosmosUltra: make(239,'stone',[[285,303,90,-6],[475,302,90,9]],
      phones(342,343,280,278,93,217,440,77,492,468,109),wreath(314,236,.84,-.026)),
    phantomAwakening: make(244,'round',baseCat,baseHeadphones,wreath(303,243,.95)),
    phantomShifting: make(243,'curl',[[292,309,89,-9],[468,308,89,9]],
      phones(345,336,285,286,91,221,443,75,490,471,108),wreath(315,233,.89,-.026)),
    phantomUltra: make(249,'curl',[[298,315,86,-6],[460,314,86,9]],
      phones(348,323,291,291,88,229,443,74,483,473,104),wreath(320,227,.84,-.020)),
    glitchFragments: make(243,'round',[[287,306,92,-12],[472,305,92,12]],baseHeadphones,wreath(303,243,.95)),
    glitchArcade: make(240,'round',[[286,305,91,-9],[472,304,91,9]],
      phones(343,344,280,279,93,218,441,76,492,469,110),wreath(311,237,.91,-.029)),
    glitchUltra: make(230,'crest',[[282,313,89,-21],[474,306,89,24]],
      phones(349,339,282,289,91,220,443,75,492,473,110),wreath(327,229,.74,-.023))
  };
  window.SlimeWearableFormFit = Object.freeze({
    variants:Object.freeze(Object.keys(table)),
    get(bodyVariant) { return Object.hasOwn(table,bodyVariant) ? table[bodyVariant] : table.classic; }
  });
})();
