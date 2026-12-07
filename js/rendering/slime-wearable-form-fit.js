/*
 * Form-aware headwear fitting. All values measured from the real painted avatar
 * at center (380,416), radius 172. Head-top measurements include native
 * antennas/hair/flame; accessory anchors describe the actual body shoulder.
 * Old named skins are kept as well as every present elemental stage/key.
 */
(() => {
  'use strict';
  const baseCat = [[284,303,92,5],[476,302,92,-5]];
  const baseHeadphones = [[380,341,345],[278,274,96,-.040],[217,543,440,79],[491,468,113],false];
  const cat = (x,y,w,rotation=5) => [[x,y,w,rotation],[760-x,y-1,w,-rotation]];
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
    fireVolcano: make(246,'crest',cat(282,305,91,5),
      phones(341,346,277,278,94,216,440,78,492,468,111),wreath(309,238,.89,-.025)),
    fireUltra: make(178,'crest',[[281,299,92,2],[479,298,92,-2]],
      [[380,333,367],[272,266,95,-.065],[211,549,442,79],[499,470,113],true],wreath(315,234,.84,-.025)),
    frost: make(242,'round',baseCat,baseHeadphones,wreath(306,241,.96)),
    frostChilled: make(244,'round',baseCat,baseHeadphones,wreath(308,237,.94,-.025)),
    frostFreezing: make(240,'crest',cat(290,306,88,5),
      phones(344,342,281,283,91,221,444,75,488,472,110),wreath(318,235,.83,-.025)),
    frostUltra: make(227,'crest',[[286,305,92,6],[474,304,92,-6]],
      [[380,341,354],[273,274,91,-.037],[211,549,447,76],[498,473,110],true],wreath(325,228,.76,-.025)),
    electric: make(241,'round',baseCat,baseHeadphones,wreath(306,241,.96)),
    electricSparks: make(244,'round',baseCat,baseHeadphones,wreath(312,236,.87,-.020)),
    electricCharged: make(244,'crest',cat(294,309,88,5),
      phones(345,336,283,286,90,221,445,75,489,472,108),wreath(319,239,.83,-.005)),
    electricUltra: make(228,'crest',[[296,317,91,5],[464,316,91,-5]],
      [[380,349,340],[281,289,90,-.031],[220,540,448,75],[490,475,109],true],wreath(333,239,.74,.010)),

    // The Psi antenna tips always remain in front. Ears live below the bulbs;
    // a low open forehead wreath deliberately sits below the middle crystal.
    psionicsBudding: make(250,'antenna',cat(263,322,79,6),
      phones(345,337,260,305,77,220,440,73,490,468,106),wreath(330,206,.68,-.016)),
    psionicsCrowned: make(247,'antenna',cat(258,330,77,7),
      phones(350,334,256,315,75,221,446,73,488,472,106),wreath(344,207,.59,-.014)),
    psionicsUltra: make(231,'antenna',cat(254,339,75,8),
      phones(357,331,252,327,74,222,449,72,490,473,105),wreath(353,208,.51,-.012)),

    technoImplants: make(243,'plate',cat(284,303,92),
      phones(337,344,281,273,91,218,429,74,490,460,108,false),wreath(302,242,.96)),
    technoUpgraded: make(243,'plate',cat(284,308,90),
      phones(340,341,278,277,89,217,431,71,491,461,107),wreath(311,240,.92,-.025)),
    technoUltra: make(229,'plate',cat(278,305,90),
      phones(344,352,273,275,90,209,436,74,500,465,112),wreath(317,242,.85,-.025)),

    sporesStage1: make(245,'spores',cat(239,356,78,8),
      phones(343,342,239,319,81,214,439,72,493,466,108),wreath(306,224,.78,-.026)),
    sporesStage2: make(240,'spores',cat(232,357,77,8),
      phones(345,354,235,325,81,207,440,73,499,469,111),wreath(310,220,.72,-.020)),
    sporesUltra: make(216,'spores',cat(254,326,78,6),
      phones(346,353,252,304,78,212,443,75,496,471,111),wreath(335,224,.61,-.025)),

    anomalyBase: make(244,'anomaly',cat(292,306,89,6),
      phones(345,334,285,282,90,221,446,74,488,472,107,false),wreath(309,229,.93,-.024)),
    anomalyEvolved: make(244,'anomaly',cat(291,307,89,6),
      phones(345,335,284,282,90,221,446,74,490,472,108,false),wreath(314,231,.89,-.025)),
    anomalyAbsolute: make(244,'anomaly',cat(290,308,89,6),
      phones(345,337,283,283,90,220,446,75,490,472,109,false),wreath(324,235,.83,-.025)),
    infinity: make(189,'hair',cat(262,294,89,7),
      phones(342,344,258,263,88,222,443,72,490,470,106),wreath(321,232,.72,-.025)),

    cosmos: make(243,'round',baseCat,baseHeadphones,wreath(301,242,.96)),
    cosmosPetrifying: make(242,'stone',cat(286,301,89),
      phones(341,340,280,275,91,218,440,76,490,468,107),wreath(308,234,.86,-.025)),
    cosmosUltra: make(239,'stone',cat(285,303,90),
      phones(342,343,280,278,93,217,440,77,492,468,109),wreath(314,236,.84,-.026)),
    phantomAwakening: make(244,'round',baseCat,baseHeadphones,wreath(303,243,.95)),
    phantomShifting: make(243,'curl',cat(290,309,89,5),
      phones(345,336,285,286,91,221,443,75,490,471,108),wreath(315,233,.89,-.026)),
    phantomUltra: make(249,'curl',cat(298,315,86,5),
      phones(348,323,291,291,88,229,443,74,483,473,104),wreath(320,227,.84,-.020)),
    glitchFragments: make(243,'round',baseCat,baseHeadphones,wreath(303,243,.95)),
    glitchArcade: make(240,'round',cat(284,305,91),
      phones(343,344,280,279,93,218,441,76,492,469,110),wreath(311,237,.91,-.029)),
    glitchUltra: make(230,'crest',cat(290,311,89,5),
      phones(349,339,282,289,91,220,443,75,492,473,110),wreath(327,229,.74,-.023))
  };
  window.SlimeWearableFormFit = Object.freeze({
    variants:Object.freeze(Object.keys(table)),
    get(bodyVariant) { return Object.hasOwn(table,bodyVariant) ? table[bodyVariant] : table.classic; }
  });
})();
