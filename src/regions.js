import curves from './impact-curves.js'
import {curve} from './mechanics.js'

export const examples={
  hitHead: ['头部','head',0,.51],
  hitChest:['胸部','chest',0,.49],
  hitBelly:['腹部','abdomen',0,.57],
  hitArmL: ['左臂','arm',1,.49],
  hitArmR: ['右臂','arm',-1,.49],
  hitLegL: ['左腿','leg',1,.61],
  hitLegR: ['右腿','leg',-1,.61],
}

// Samples: primary shock, delayed turn, protective fold, weight transfer,
// and opposite-arm recovery. Hit location and slash direction are independent.
export function localResponse(force,u){
  const {zone,limb,heavy,slash,side,down=0}=force
  if(!zone)return null
  const gain=heavy?1.08:.94
  const channel=i=>gain*curve(curves[zone],u,i)
  const shock=channel(0),turn=channel(1),fold=channel(2),load=channel(3),balance=channel(4)
  const dir=limb||Math.sign(slash)||Math.sign(side)||1
  return {zone,limb,dir,shock,turn,fold,load,balance,down}
}

