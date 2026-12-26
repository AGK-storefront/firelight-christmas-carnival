export class Counter {
  constructor(seconds){
    this.seconds=seconds
    this.points=0
    this.recent=[]
    this.seen=[-Infinity,-Infinity]
    this.start=null
    this.last=-1
    this.armed=[false,false]
  }
  left(now){return this.start===null?this.seconds:Math.max(0,this.seconds-(now-this.start)/1000)}
  hit(side,now){
    if(!this.left(now)||this.last===side)return false
    if(this.start===null||now<this.start)return false
    // Count actual crossings. At 60 fps, 24 raises/s can alternate
    // between two and three frames apart, so a fixed 42 ms gate loses raises.
    while(this.recent.length && now-this.recent[0]>=1000-1e-6)this.recent.shift()
    if(this.recent.length>=24)return false
    this.recent.push(now)
    this.last=side
    this.points++
    return true
  }
  frame(points,now){
    const shoulders=[points?.[11],points?.[12]]
    const usable=p=>p&&p.visibility>=.30&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1
    const both=shoulders.every(usable)
    const width=both?Math.abs(shoulders[0].x-shoulders[1].x):0
    const center=both?(shoulders[0].x+shoulders[1].x)/2:.5
    this.visible=[false,false]
    this.high=[false,false]
    const raised=[]
    for(let side=0;side<2;side++){
      const s=shoulders[side],w=points?.[15+side]
      if(now-this.seen[side]>320)this.armed[side]=false
      if(!usable(s)||!w||w.visibility<.30)continue
      const wrongSide=width>.07&&(w.x-center)*Math.sign(s.x-center)<-width*.12
      if(wrongSide)continue
      if(w.y>1&&w.x>=0&&w.x<=1){
        this.armed[side]=true
        this.seen[side]=now
        continue
      }
      if(!usable(w))continue
      this.visible[side]=true
      this.seen[side]=now
      // During fast raises the wrist can lag behind the rest of the hand.
      // Use a bounded estimate of the palm from the index and little finger.
      const fingers=[points[17+side],points[19+side]]
      const lift=fingers.every(usable)?Math.max(0,Math.min(.05,width*.2,
        .32*(w.y-(fingers[0].y+fingers[1].y)/2))):0
      const height=s.y-w.y+lift
      const margin=Math.max(.012,Math.min(.024,width*.065))
      if(s.y-w.y < -margin*1.6 && height < margin)this.armed[side]=true
      this.high[side]=height>margin
      if(this.high[side]&&this.armed[side])raised.push(side)
    }
    for(const side of raised)this.armed[side]=false
    if(raised.length===1)this.hit(raised[0],now)
    return !this.visible.some(Boolean)?'lost':raised.length===2?'both':'tracking'
  }
}
