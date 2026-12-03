/* Motion polish (v61): hit-synced body acting for moves where the character mostly stood still while its effect played.
   The table holds, per move, the moments its hits land (0..1 of the whole move, measured from the moves themselves),
   where the wind-up may start (after the special cut-in), how early the throw happens before the first hit, and a strength.
   Layer: wind-up (lean back, squash) -> throw (snap forward) -> a forward "take that" pulse on every hit ->
   a bigger finisher on the last hit -> a small hop of joy. Moves that already travel or were hand-tuned are not listed. */
(function (G) {
  'use strict';
  var A = G.ATK; if (!A || !A.U || !A.U.acting) return;
  var U = A.U, bell = U.bell;
  var T = {"a01":{"s":{"h":[0.578,0.703,0.849],"w":0.311,"l":0.08,"k":1}},"a02":{"a":{"h":[0.729],"w":0.04,"l":0.15,"k":1},"s":{"h":[0.753],"w":0.303,"l":0.08,"k":0.9}},"a06":{"a":{"h":[0.704],"w":0.04,"l":0.15,"k":0.35},"s":{"h":[0.562,0.705,0.814],"w":0.287,"l":0.08,"k":0.72}},"a07":{"s":{"h":[0.548,0.624,0.7,0.814],"w":0.287,"l":0.08,"k":0.84}},"a08":{"a":{"h":[0.5,0.65,0.808],"w":0.04,"l":0.15,"k":0.6}},"a09":{"a":{"h":[0.548],"w":0.04,"l":0.15,"k":0.87}},"a10":{"a":{"h":[0.422,0.627],"w":0.04,"l":0.15,"k":0.35},"s":{"h":[0.48,0.539,0.593,0.647,0.706,0.76],"w":0.295,"l":0.08,"k":1}},"a12":{"a":{"h":[0.6,0.642,0.683,0.733,0.775],"w":0.04,"l":0.15,"k":0.71},"s":{"h":[0.618,0.706,0.794,0.868],"w":0.295,"l":0.08,"k":0.99}},"a14":{"a":{"h":[0.594],"w":0.04,"l":0.15,"k":0.35}},"a15":{"a":{"h":[0.667],"w":0.04,"l":0.15,"k":0.38},"s":{"h":[0.509,0.583,0.657,0.736,0.81,0.819],"w":0.28,"l":0.08,"k":0.71}},"a16":{"a":{"h":[0.623,0.728,0.842],"w":0.04,"l":0.15,"k":0.7}},"a17":{"a":{"h":[0.578],"w":0.04,"l":0.15,"k":0.58}},"a21":{"a":{"h":[0.667],"w":0.04,"l":0.15,"k":1}},"a22":{"s":{"h":[0.613,0.828],"w":0.295,"l":0.08,"k":0.35}},"a27":{"a":{"h":[0.563,0.594,0.615],"w":0.04,"l":0.15,"k":0.97}},"a28":{"a":{"h":[0.5],"w":0.04,"l":0.15,"k":1},"s":{"h":[0.408,0.482,0.561,0.636,0.711,0.789,0.864],"w":0.267,"l":0.08,"k":1}},"a29":{"a":{"h":[0.481],"w":0.04,"l":0.15,"k":1}},"a30":{"a":{"h":[0.454,0.657],"w":0.04,"l":0.15,"k":0.83},"s":{"h":[0.644,0.704,0.759,0.815,0.87,0.912],"w":0.28,"l":0.08,"k":0.8}},"a31":{"s":{"h":[0.428,0.554,0.725],"w":0.273,"l":0.08,"k":0.35}},"a33":{"s":{"h":[0.515],"w":0.295,"l":0.08,"k":0.35}},"a34":{"a":{"h":[0.535,0.632,0.737],"w":0.04,"l":0.15,"k":1},"s":{"h":[0.486,0.565,0.639,0.713,0.847],"w":0.28,"l":0.08,"k":0.98}},"a35":{"a":{"h":[0.483],"w":0.04,"l":0.15,"k":1}},"a39":{"a":{"h":[0.627,0.725],"w":0.04,"l":0.15,"k":0.65},"s":{"h":[0.639,0.681,0.722,0.769,0.81,0.875],"w":0.28,"l":0.08,"k":0.78}}};
  function polish(c, u, o) {
    var h = o.h, n = h.length, f = h[n - 1], k = o.k, H = c.rig.h || 500;
    var r = Math.max(o.w + .06, h[0] - o.l);
    U.acting(c, u, o.w, r, { amt: k * .8, len: .18 });
    if (n > 1) U.kicks(c, u, h.slice(0, n - 1), -k * .9, .08);
    U.acting(c, u, f - .08, f, { amt: k * 1.1, len: .22, lift: .25 });
    var hop = bell(u, f + .12, f + .26) * k; c.root.y -= H * .035 * hop; c.root.sy *= 1 + .04 * hop; c.root.sx *= 1 - .02 * hop;
  }
  function wrap(mv, o) {
    if (!mv || mv._polished) return; var pose = mv.pose; mv._polished = true;
    mv.pose = function (c, u, S) { pose(c, u, S); polish(c, u, o); };
  }
  for (var id in T) { if (!A[id]) continue; if (T[id].a) wrap(A[id], T[id].a); if (T[id].s) wrap(A[id].sp, T[id].s); }
  A.POLISH = T;
})(window);
