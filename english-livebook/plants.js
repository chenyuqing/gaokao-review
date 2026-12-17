import * as T from 'three'
import {plantStory,teaStory} from './unit6_scenes.js'

// Unit 6 scenes share the textbook rig and expose the same draw/hit interface as Unit 5.
export function makePlants(page,rig){
  const {renderer,scene,camera}=rig
  scene.background=new T.Color(page===96?0xdcebc5:0xf1e2c4)
  const built=page===96?plantStory(rig):teaStory(rig)
  const {keys,animate,aliases,targets}=built
  const ray=new T.Raycaster()
  function shown(o){
    for(let n=o;n;n=n.parent)if(!n.visible)return false
    return true
  }
  function hit(x,y){
    ray.setFromCamera({x,y},camera)
    const live=targets.filter(shown)
    let o=ray.intersectObjects(live,true).find(i=>shown(i.object))?.object
    while(o&&!o.userData.term)o=o.parent
    return o?.userData.term
  }
  const ring=rig.put(scene,new T.Mesh(new T.TorusGeometry(1,.016,8,84),new T.MeshBasicMaterial({color:0xffd638,depthTest:false})),0,0,0)
  ring.rotation.x=-Math.PI/2
  ring.renderOrder=30
  const bounds=new T.Box3(),center=new T.Vector3(),size=new T.Vector3()
  function highlight(word){
    ring.visible=false
    const o=targets.find(target=>shown(target)&&target.userData.term===word)
    if(!o)return
    bounds.setFromObject(o)
    if(bounds.isEmpty())return
    bounds.getCenter(center);bounds.getSize(size)
    ring.position.set(center.x,bounds.min.y+.055,center.z)
    ring.scale.set(Math.max(.55,size.x*.58),Math.max(.55,size.z*.58),1)
    ring.visible=true
  }
  function draw(t,word='',angle=0,zoom=1,tilt=0){
    if(!rig.frame(t,keys,angle,zoom,tilt))return
    animate(t)
    highlight(aliases[word]||word)
    renderer.render(scene,camera)
  }
  return {draw,hit}
}
