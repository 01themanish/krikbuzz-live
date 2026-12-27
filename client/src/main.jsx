import {startTransition,useState,useEffect,useContext} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Routes,Route,NavLink,Link,Navigate,useLocation,useNavigate} from 'react-router-dom'
import {Sun,Moon,Settings2,Trophy,Medal,ArrowRight,ArrowUpRight,Radio,Sparkles,Target,MessagesSquare,Eye,EyeOff,LogOut,ShieldCheck,X} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import {api,path,useLive} from './live'
import {Theme,Session,Live,avatar,useAuth,useLiveData,Loading,Flag,Result,overs,accuracy} from './common'
import Match from './Match'
import {History} from './Panels'
import Alerts from './Alerts'
function Header(){
 const {user}=useAuth(),{dark,toggle}=useContext(Theme)
 return <header>
      <div className="wrap bar">
        <Link className="brand" to="/">
          <img src="/icon.svg" width="35" alt=""/>Krikbuzz <em>Live</em></Link>
 <nav>
          <NavLink to="/">Home</NavLink>
          <NavLink to="/matches">Matches</NavLink>
          <NavLink to="/match">
            <i/>Live centre</NavLink>
        </nav>
 <div className="flex items-center gap-3 ml-auto">
          <button className="icon" aria-label={dark?'Switch to light mode':'Switch to dark mode'} onClick={toggle}>{dark?<Moon/>:<Sun/>}</button>
 {user?<Link to="/profile" aria-label="Profile">{avatar(user.name)}</Link>:<>
            <Link className="login" to="/login">Log in</Link>
            <Link className="btn" to="/signup">Sign up</Link>
          </>}</div>
      </div>
    </header>
}
function Preview(){
 const {m,status}=useLiveData()
 if(!m)return <Loading/>
 const cards=m.simulatorState.cards
 return <article className="preview panel">
      <div className="between">
        <b className="live">
          <i/>{status==='Live'?'LIVE':status}</b>
        <small>T20 · Simulated match</small>
      </div>
 <p className="muted text-sm mt-4">{m.venue}</p>
 {m.teams.map((name,i)=><div key={name} className="team">
        <Flag i={i}/>{name}<strong>{cards[i]?cards[i].runs+'/'+cards[i].wickets:'Yet to bat'}</strong>{cards[i]&&<small>({overs(cards[i].legal)})</small>}</div>)}
 <div className="recent">
        <small>Last six</small>{cards.at(-1).recent.map((k,i)=><Result k={k} key={i}/>)}{!cards.at(-1).recent.length&&'Awaiting play'}</div>
 <Link className="between more" to="/match">View match <ArrowUpRight size={18}/></Link>
    </article>
}
const features=[[Radio,'Live scores','Follow every ball with a full scorecard.','commentary'],[Sparkles,'AI commentary','Get the story behind each delivery.','commentary'],[Target,'Predictions','Call the next over and earn points.','predictions'],[MessagesSquare,'Fan chat','Join the conversation as it happens.','chat']]
function Home(){
 return <>
      <section className="hero">
        <div className="wrap heroInner">
          <div>
            <div className="eyebrow">
              <Radio size={17}/> T20 MATCH CENTRE</div>
            <h1>Every ball.<br/>
              <span>Every moment.</span></h1>
            <p>Follow live cricket, predict the next over and talk tactics with fans in one place.</p>
            <Link className="btn bright" to="/match">Watch live match <ArrowRight size={19}/></Link>
          </div>
          <Preview/>
        </div>
      </section>
 <section className="wrap section">
        <h2>Inside the match centre</h2>
        <div className="features">{features.map(([Icon,name,detail,to])=><Link key={name} to={'/match/'+to}>
            <Icon/>
            <h3>{name}</h3>
            <p>{detail}</p></Link>)}</div>
      </section>
    </>
}
function Auth({signup}){
 const {enter,user}=useAuth(),[show,visible]=useState(false),[busy,wait]=useState(false),[error,report]=useState('')
 const loc=useLocation()
 if(user)return <Navigate to={loc.state?.from||'/match'} replace/>
 async function submit(e){
 e.preventDefault()
 const data=Object.fromEntries(new FormData(e.currentTarget))
 if(signup&&data.password!==data.confirm)return report('Passwords do not match.')
 report('');wait(true)
 try{enter((await api.post('/auth/'+(signup?'signup':'login'),data)).data)}catch(e){report(e.message)}finally{wait(false)}
 }
 return <form className="panel auth" onSubmit={submit}>
      <h2>{signup?'Create an account':'Welcome back'}</h2>
      <p className="muted">Join the Krikbuzz Live fan community.</p>
 {Object.entries({...(signup?{name:'Full name'}:{}),email:'Email',password:'Password',...(signup?{confirm:'Confirm password'}:{})}).map(([key,label])=>{
 const secret=['password','confirm'].includes(key)
 return <label key={key}>{label}<input name={key} required autoComplete={secret?signup?'new-password':'current-password':key} minLength={secret?8:2} maxLength={secret?72:key==='name'?50:254} type={secret&&!show?'password':key==='email'?'email':'text'}/>{key==='password'&&<button className="icon reveal" type="button" aria-label={show?'Hide passwords':'Show passwords'} onClick={()=>visible(!show)}>{show?<EyeOff/>:<Eye/>}</button>}</label>
 })}
 {error&&<p role="alert">{error}</p>}<button className="btn w-full" disabled={busy}>{busy?'Please wait…':signup?'Sign up':'Log in'}</button>
 <Link className="more" state={loc.state} to={signup?'/login':'/signup'}>{signup?'Already registered? Log in':'New here? Sign up'}</Link>
    </form>
}
function Profile(){
 const {user,leave}=useAuth(),{profile,board}=useLiveData(),{dark,toggle}=useContext(Theme)
 const rank=board.findIndex(x=>x._id===user._id)+1
 return <div className="wrap section profile">
   <section className="panel profile-summary">
     <div className="identity">
       {avatar(user.name)}
       <div><h1>{user.name}</h1><p className="muted">{user.email}</p></div>
     </div>
     <dl className="profile-stats">
       <div><dt><Trophy/>Lifetime points</dt><dd>{profile.stats?.points ?? 0}</dd></div>
       <div><dt><Target/>Accuracy</dt><dd>{accuracy(profile.stats)}</dd></div>
       <div><dt><Medal/>Match rank</dt><dd>{rank ? '#' + rank : '—'}</dd></div>
     </dl>
   </section>
   <section className="panel pad preferences">
     <h3><Settings2/>Preferences</h3>
     <div className="preference">
       <strong>Theme</strong>
       <div role="group" aria-label="Theme" className="theme-options">
         <button aria-pressed={!dark} onClick={()=>dark && toggle()}><Sun/>Light</button>
         <button aria-pressed={dark} onClick={()=>!dark && toggle()}><Moon/>Dark</button>
       </div>
     </div>
     <Alerts/>
     {user.role==='admin' && <Link className="outline" to="/admin"><ShieldCheck/>Admin dashboard</Link>}
     <button className="logout" onClick={leave}><LogOut/>Log out</button>
   </section>
   <History profileView/>
 </div>
}
function Admin(){
 const {m}=useLiveData(),[stats,set]=useState(),[error,report]=useState(''),[busy,wait]=useState(false)
 useEffect(()=>{api.get(path+'/admin').then(r=>{set(r.data);report('')}).catch(e=>report(e.message))},[m?.latestSequence])
 async function simulate(){wait(true);try{await api.post(path+'/simulate')}catch(e){report(e.message)}finally{wait(false)}}
 return <section className="wrap section">
      <h2>Simulator control</h2>{error&&<p role="alert">{error}</p>}{stats?<div className="panel pad">{Object.entries(stats).map(([k,v])=><div className="between item" key={k}>
          <span className="capitalize">{k}</span>
          <b>{v}</b></div>)}<button className="btn mt-4" onClick={simulate} disabled={busy}>Simulate delivery</button>
      </div>:<Loading/>}</section>
}
function Guard({admin,children}){
 const {user}=useAuth()
 if(!user)return <Navigate to="/login" state={{from:location.pathname}} replace/>
 if(admin&&user.role!=='admin')return <Navigate to="/profile" replace/>
 return children
}
function App(){
 const [user,setUser]=useState(()=>{try{return JSON.parse(localStorage.getItem('fan')||'null')}catch{return null}}),[notice,tell]=useState(''),[dark,theme]=useState(()=>localStorage.theme?localStorage.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches)
 const data=useLive(user),navigate=useNavigate()
 function leave(expired=false){
 localStorage.removeItem('fan')
 localStorage.removeItem('token')
 // Keep the router and the protected route guard in the same render.
 startTransition(() => {
   navigate(expired ? '/login' : '/', {replace:true})
   setUser(null)
   tell(expired ? 'Session expired. Please log in.' : 'Logged out.')
 })
 }
 useEffect(()=>{const fn=()=>leave(true);window.addEventListener('expired',fn);return ()=>window.removeEventListener('expired',fn)},[])
 useEffect(()=>{document.documentElement.classList.toggle('dark',dark)},[dark])
 useEffect(()=>{const timer=setTimeout(()=>tell(''),4000);return ()=>clearTimeout(timer)},[notice])
 function enter({token,user}){
 localStorage.setItem('fan',JSON.stringify(user));localStorage.setItem('token',token);setUser(user);tell('Welcome, '+user.name)
 }
 return <Theme.Provider value={{dark,toggle:()=>{localStorage.theme=dark?'light':'dark';theme(!dark)}}}>
      <Session.Provider value={{user,enter,leave:()=>leave()}}>
        <Live.Provider value={data}>
 <Header/>{notice&&<div role="status" className="toast">{notice}</div>}
 {data.m&&data.status!=='Live'&&<div className="notice text-center" role="status">{data.status} · Score may be stale · Last updated {new Date(data.m.updatedAt).toLocaleString()}</div>}
 {data.error&&<div className="notice between" role="alert">{data.error}<button aria-label="Dismiss" onClick={data.clear}>
              <X/></button>
          </div>}
 <main>
            <Routes>
              <Route path="/" element={<Home/>}/>
              <Route path="/matches" element={<section className="wrap section">
                  <h2>Live matches</h2>
                  <div className="max-w-lg">
                    <Preview/></div>
                </section>}/>
              <Route path="/match/:tab?" element={<Match/>}/>
              <Route path="/signup" element={<Auth signup/>}/>
              <Route path="/login" element={<Auth/>}/>
              <Route path="/profile" element={<Guard>
                  <Profile/></Guard>}/>
              <Route path="/admin" element={<Guard admin>
                  <Admin/></Guard>}/>
              <Route path="*" element={<Navigate to="/" replace/>}/>
            </Routes>
          </main>
 <footer>
            <div className="wrap between">
              <b>Krikbuzz Live</b>Made by Manish Kumar</div></footer>
 </Live.Provider>
      </Session.Provider>
    </Theme.Provider>
}
createRoot(document.getElementById('root')).render(<BrowserRouter>
    <App/></BrowserRouter>)
if(import.meta.env.PROD&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js')
