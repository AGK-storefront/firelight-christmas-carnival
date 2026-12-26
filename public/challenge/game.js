import {mountArtwork} from './firelight-art.js'
import {Counter} from './counter.mjs?v=11'
const $=id=>document.getElementById(id)
mountArtwork($('logo'),'flame')
mountArtwork($('scene'),'scene')
const video=document.querySelector('video'), ctx=$('overlay').getContext('2d')
const seconds=9
let begin=null,mode='home',game,stream,tracker,loading,version=0,lastFrame=-1,done=false
function countdown(){
  begin=performance.now()+3000
  $('count').hidden=false
  $('count').textContent='3'
  say('Get ready!',mode==='keys'?'Alternate 6 and 7 when the countdown ends.':'Keep your shoulders near the middle of the screen and hands apart.')
}
function say(title,detail){
  if($('status').textContent!==title)$('status').textContent=title
  if($('hint').textContent!==detail)$('hint').textContent=detail
}
function display(now){
  const remaining=game.left(now),elapsed=seconds-remaining
  $('score').value=game.points
  $('time').value=(Math.ceil(remaining*10)/10).toFixed(1)
  $('speed').value=(game.points/Math.max(1,elapsed)).toFixed(1)
  if(!remaining&&!done){
    done=true
    stop()
    view('home')
    $('total').value=game.points
    $('use').hidden=!isTurn
    $('result').showModal()
  }
}
function stop(){
  stream?.getTracks().forEach(t=>t.stop())
  video.srcObject=null
  stream=null
}
function view(which){
  $('stage').classList.toggle('live',which==='camera')
  video.hidden=$('overlay').hidden=which!=='camera'
  $('hands').hidden=which!=='keys'
  $('scene').hidden=which!=='home'
}
function reset(next='home'){
  version++
  stop()
  mode=next
  done=false
  game=new Counter(seconds)
  display(performance.now())
  begin=null
  $('count').hidden=true
  $('result').close()
  $('total').value=''
  view(mode==='keys'?'keys':'home')
  $('start').disabled=false
  $('start').textContent=mode==='home'?'Start camera':'Restart'
  $('keys').textContent=mode==='home'?'Keyboard mode':'Main menu'
  $('six').className=$('seven').className=''
  if(mode==='home')say('Raise one hand above your shoulder, then switch sides.','Get ready for a 3-second countdown, then score as many raises as you can in 9 seconds.')
  else if(mode==='keys')countdown()
  else{
    say('Preparing camera…','Allow camera access and step back until both shoulders and wrists are in view.')
    $('start').disabled=true
    camera(version)
  }
  if(mode!=='home')loop(version)
}
async function model(){
  const {PoseLandmarker,FilesetResolver}=await import('./vendor/vision_bundle.mjs')
  return PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('/challenge/vendor/wasm'),{
    baseOptions:{modelAssetPath:'/challenge/vendor/pose.task'},runningMode:'VIDEO',numPoses:1})
}
async function camera(id){
  try{
    loading??=model().catch(e=>{loading=null;throw e})
    tracker=await loading
    if(version!==id)return
    const s=await navigator.mediaDevices.getUserMedia({video:{width:960,height:540,frameRate:{ideal:60}},audio:false})
    if(version!==id){s.getTracks().forEach(t=>t.stop());return}
    stream=s
    video.srcObject=s
    await video.play()
    if(version!==id)return
    lastFrame=-1
    view('camera')
    countdown()
    $('start').disabled=false
    s.getVideoTracks()[0].onended=()=>{if(id===version&&!done)fail('Camera disconnected')}
  }catch(e){if(id===version)fail(e.name==='NotAllowedError'?'Camera permission needed':e.name==='NotFoundError'?'No camera found':'Camera unavailable')}
}
function fail(message){
  reset()
  say(message,'Check camera access in your browser and system settings, or choose keyboard mode.')
}
function pose(now){
  const p=tracker.detectForVideo(video,now).landmarks[0]
  const state=game.frame(p,now)
  const preparing=now<begin
  ctx.clearRect(0,0,960,540)
  if(state!=='lost')game.lastVisible=now
  if(state==='lost'){if(!preparing&&now-(game.lastVisible??begin)>350)say('Move back so your hands stay in view.','Keep hands near chest height between raises.');return}
  for(let i=11;i<=12;i++){
    const s=p[i],w=p[i+4]
    if(!game.visible[i-11])continue
    ctx.strokeStyle='#ffe5a4'
    ctx.lineWidth=4
    ctx.setLineDash([9,6])
    ctx.beginPath()
    ctx.moveTo(s.x*960,s.y*540)
    ctx.lineTo(w.x*960,s.y*540)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle=game.high[i-11]?'#ffd58e':'#fff1d4'
    ctx.fillRect(w.x*960-9,w.y*540-9,18,18)
    ctx.strokeStyle='#442740'
    ctx.strokeRect(w.x*960-9,w.y*540-9,18,18)
  }
  if(preparing)return
  if(state==='both')say('One arm at a time','Lower your hands and raise one wrist above its shoulder.')
  else if(game.points)say('Switch sides!','Keep your hands apart and alternate above the gold lines.')
  else say('Go! Raise either hand.','Cross the gold shoulder line to score.')
}
function loop(id){
  function tick(){
    if(version!==id||done)return
    const now=performance.now()
    if(begin!==null){
      if(now<begin)$('count').textContent=Math.ceil((begin-now)/1000)
      else if(game.start===null){
        game.start=begin
        $('count').hidden=true
        say(mode==='keys'?'Go! Alternate 6 and 7.':'Go! Alternate your arms.',mode==='keys'?'Press the keys or tap the hands.':'Raise one hand above its shoulder at a time.')
      }
    }
    if(game.left(now)&&mode==='camera'&&!video.hidden&&video.readyState>=2&&video.currentTime!==lastFrame){
      lastFrame=video.currentTime
      try{pose(now)}catch{fail('Tracking interrupted');return}
    }
    display(now)
    if(!done)requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
function press(i){
  if(mode!=='keys'||done||game.start===null||!game.hit(i,performance.now()))return
  display(performance.now())
  $('six').className=i?'down':'up'
  $('seven').className=i?'up':'down'
  say('Next up · '+(i?'6':'7'),'Keep alternating until time runs out.')
}
window.onkeydown=e=>{
  if(e.key==='Escape')reset()
  if(!e.repeat&&['6','7'].includes(e.key))press(Number(e.key)-6)
}
$('six').onclick=()=>press(0)
$('seven').onclick=()=>press(1)
$('start').onclick=()=>reset(mode==='home'?'camera':mode)
$('keys').onclick=()=>reset(mode==='home'?'keys':'home')
$('again').onclick=()=>reset(mode)
const embedded=window.parent!==window
const isTurn=embedded&&new URLSearchParams(location.search).get('turn')==='1'
if(embedded)$('menu').textContent='Staff desk'
$('menu').onclick=()=>embedded?parent.postMessage({type:'challenge-close'},location.origin):reset()
$('use').onclick=()=>{
  if(isTurn&&done)parent.postMessage({type:'challenge-result',score:game.points},location.origin)
}
$('result').oncancel=e=>{e.preventDefault();reset()}
window.onpagehide=()=>reset()
reset()
