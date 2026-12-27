import {createContext,useContext} from 'react'
import {Link} from 'react-router-dom'
import {Wifi,WifiOff} from 'lucide-react'
export const Session=createContext(),Theme=createContext(),Live=createContext()
export const useLiveData=()=>useContext(Live)
export const useAuth=()=>useContext(Session)
export const overs=n=>Math.floor(n/6)+'.'+n%6
export const rate=(n,b,k=6)=>b?(n*k/b).toFixed(2):'0.00'
export const time=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})
export const accuracy=x=>x?.total?Math.round(100*x.correct/x.total)+'%':'—'
export const avatar=name=><span className="avatar">{name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase()}</span>
export function Flag({i}){
 return <svg className="flag" viewBox="0 0 60 40" aria-hidden="true">{i===0?<>
        <path fill="#fff" d="M0 0H60V40H0z"/>
        <path fill="#ff9933" d="M0 0H60V13.33H0z"/>
        <path fill="#138808" d="M0 26.66H60V40H0z"/>
        <circle cx="30" cy="20" r="5.6" fill="none" stroke="#001577"/>{Array.from({length:12},(_,n)=><path key={n} transform={'rotate('+15*n+' 30 20)'} stroke="#001577" strokeWidth=".4" d="M30 14.4v11.2"/>)}</>:<>
        <path fill="#08217a" d="M0 0H60V40H0z"/>
        <path d="M0 0L30 18M30 0L0 18M15 0v18M0 9h30" stroke="white" strokeWidth="4"/>
        <path d="M0 0L30 18M30 0L0 18" stroke="#e22"/>
        <path d="M15 0v18M0 9h30" stroke="#e22" strokeWidth="2.5"/>{[[15,29,6],[45,7,3],[37,18,3],[52,15,3],[45,32,3],[49,23,2]].map(([x,y,r])=><polygon fill="white" key={y} points={Array.from({length:14},(_,i)=>[x+Math.sin(i*Math.PI/7)*r*(i%2?.45:1),y-Math.cos(i*Math.PI/7)*r*(i%2?.45:1)].join(',')).join(' ')}/>)}</>}</svg>
}
export function Result({k}){return <span className={'ball k'+k} title={({W:'Wicket',Wd:'Wide',Nb:'No-ball',0:'Dot ball'})[k]||k+' runs'}>{k}</span>}
export function Connection(){
 const {status}=useLiveData()
 return <span className="inline-flex items-center gap-1 text-xs">{status==='Live'?<Wifi size={15}/>:<WifiOff size={15}/>}{status}</span>
}
export function Loading(){
 const {error,status}=useLiveData()
 return <div className="panel p-6" role="status">{error||status+' · Loading match…'}<div className="skeleton"/>
    </div>
}
export function SignIn({children}){
 const {user}=useAuth()
 return user?children:<p className="notice">
      <Link to="/login" state={{from:location.pathname}}>Log in</Link> to participate or <Link to="/signup" state={{from:location.pathname}}>create an account</Link>.</p>
}
