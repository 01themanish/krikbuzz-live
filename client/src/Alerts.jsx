import {useEffect,useState} from 'react'
import {Bell} from 'lucide-react'
import {api,path} from './live'
export default function Alerts(){
 const [sub,set]=useState(),[error,report]=useState(''),[busy,wait]=useState(false)
 const key=import.meta.env.VITE_VAPID_PUBLIC_KEY
 const available=key&&import.meta.env.PROD&&'PushManager' in window&&'Notification' in window&&'serviceWorker' in navigator
 useEffect(()=>{if(available)navigator.serviceWorker.ready.then(r=>r.pushManager.getSubscription()).then(set).catch(e=>report(e.message))},[])
 async function toggle(){
 wait(true);report('')
 try{
 if(sub){
 await api.delete(path+'/push',{data:{endpoint:sub.endpoint}})
 await sub.unsubscribe();set(null)
 }else{
 if(await Notification.requestPermission()!=='granted')throw Error('Allow notifications in your browser settings.')
 const r=await navigator.serviceWorker.ready
 const s=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
 try{await api.post(path+'/push',s.toJSON());set(s)}catch(e){await s.unsubscribe();throw e}
 }
 }catch(e){report(e.message)}finally{wait(false)}
 }
 return <div className="preference">
   <strong className="flex items-center gap-2"><Bell size={17}/>Wicket alerts</strong>
   {available ? <button type="button" role="switch" aria-label="Wicket alerts"
     aria-checked={Boolean(sub)} disabled={busy||sub===undefined} className="alert-switch" onClick={toggle}>
     {busy?'Updating…':sub===undefined?'Checking…':sub?'On':'Off'}
   </button> : <small>Unavailable</small>}
   {error && <p role="alert">{error}</p>}
 </div>
}
