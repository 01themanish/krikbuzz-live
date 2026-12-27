import {History as HistoryIcon} from 'lucide-react'
import {Link as ProfileLink} from 'react-router-dom'
import {useState,useEffect,useRef} from 'react'
import {Target,Trophy,Send,Mic,MessagesSquare,Sparkles,Trash2} from 'lucide-react'
import {useAuth,useLiveData,SignIn,avatar,accuracy,time} from './common'
import {api,path} from './live'
export function History({profileView=false}){
 const {profile}=useLiveData()
 return <section className={profileView?'panel pad profile-history':'panel pad mt-4'}>
      <h3>{profileView && <HistoryIcon/>}Prediction history</h3>
      {profile.history.length===0 && (profileView ? <div className="history-empty">
        <p>Your predictions will appear here once you pick an over.</p>
        <ProfileLink className="btn" to="/match/predictions">Make a prediction</ProfileLink>
      </div> : <p className="empty">Your over predictions will appear here.</p>)}{profile.history.map(p=><div className="item between flex-wrap" key={p._id}>
        <div>Inn {p.innings} · Over {p.over}<small className="block">{new Date(p.createdAt).toLocaleString()}</small>
        </div>
        <span>{p.bucket} runs</span>
        <b>{p.status==='settled'?p.actualRuns+' runs · +'+p.points+' pts':p.status==='open'?'Submitted':'Void'}</b>
      </div>)}</section>
}
export function Predictions({compact}){
 const {m,profile,refresh,status}=useLiveData(),{user}=useAuth()
 const innings=m.matchStatus==='break'?2:m.currentInnings,over=m.matchStatus==='break'?1:m.simulatorState.cards.at(-1).overs.length+1
 const existing=profile.history.find(p=>p.matchCycleId===m.matchCycleId&&p.innings===innings&&p.over===over)
 const [pick,set]=useState(''),[error,report]=useState(''),[busy,wait]=useState(false)
 useEffect(()=>{set('');report('')},[innings,over,m.matchCycleId])
 async function submit(){
 wait(true);report('')
 try{await api.post(path+'/predictions',{matchCycleId:m.matchCycleId,innings,over,bucket:pick});await refresh()}catch(e){report(e.message)}finally{wait(false)}
 }
 return <>
      <section className="panel pad">
        <h3>
          <Target/> Predict the over</h3>
 {over>20||m.matchStatus==='complete'?<p className="notice">Locked until the next innings.</p>:<>
 <p className="my-3">Innings {innings} · Over {over} <b className="deadline">{existing?'Submitted':status==='Live'?'Open':'Offline'}</b>
          </p>
 <p>How many runs, including extras?</p>
 <div className="choices">{['0-5','6-10','11+'].map(k=><button key={k} aria-pressed={(existing?.bucket||pick)===k} disabled={!!existing||!user} onClick={()=>set(k)}>{k} runs</button>)}</div>
 <SignIn>{existing?<p role="status">Confirmed · {existing.bucket} runs</p>:<button className="btn w-full" disabled={busy||!pick||status!=='Live'} onClick={submit}>{busy?'Submitting…':'Submit prediction'}</button>}</SignIn>
        </>}
 {error&&<p role="alert">{error}</p>}<small className="block mt-3">Locks on the first ball, including extras. Exact +10 · Adjacent +3 · Otherwise 0. Partial overs count. Unplayed overs are void.</small>
      </section>{!compact&&user&&<History/>}</>
}
export function Board(){
 const {user}=useAuth(),{board}=useLiveData()
 return <section className="panel pad">
      <h3>
        <Trophy/> Live leaderboard</h3>{!board.length&&<p className="empty">Rankings appear after the first predicted over finishes.</p>}
 {board.map((p,i)=><div className={'item flex items-center gap-2 '+(p._id===user?._id?'mine':'')} key={p._id}>
        <b className={i<3?'medal':''}>#{i+1}</b>{avatar(p.name)}<div className="min-w-0 flex-1">
          <b>{p.name}{p._id===user?._id?' (you)':''}</b>
          <small className="block">{p.correct}/{p.total} correct · {accuracy(p)}</small>
        </div>
        <strong>{p.points} pts</strong>
      </div>)}</section>
}
function Composer({send,busy,ask}){
 const [text,input]=useState(''),[error,report]=useState(''),[listening,listen]=useState(false)
 const Voice=window.SpeechRecognition||window.webkitSpeechRecognition
 function voice(){
 try{
 const mic=new Voice();mic.lang='en-IN'
 mic.onresult=e=>input(e.results[0][0].transcript)
 mic.onerror=()=>report('Voice input unavailable. Type your question.')
 mic.onend=()=>listen(false);mic.start();listen(true)
 }catch{report('Microphone unavailable.')}
 }
 return <form onSubmit={async e=>{e.preventDefault();report('');if(!text.trim())return report('Enter some text first.');if(await send(text.trim()))input('')}}>
      <div className="composer">
        <input aria-label={ask?'Question':'Message'} placeholder={ask?'Ask about this match…':'Write a message…'} value={text} onChange={e=>input(e.target.value)} maxLength={ask?250:300} disabled={busy}/>{ask&&Voice&&<button type="button" className="icon" onClick={voice} disabled={listening} aria-label="Dictate question">
          <Mic/>
        </button>}<button className="btn" disabled={busy} aria-label="Send">
          <Send/></button>
      </div>{listening&&'Listening…'}{error&&<p role="alert">{error}</p>}</form>
}
function useBottom(items){
 const ref=useRef()
 useEffect(()=>{if(ref.current)ref.current.scrollTop=ref.current.scrollHeight},[items.length,items.at(-1)?._id])
 return ref
}
export function Chat(){
 const {messages,status}=useLiveData(),[error,report]=useState(''),[busy,wait]=useState(false),ref=useBottom(messages)
 async function send(text){
 report('');wait(true)
 try{await api.post(path+'/chat',{text});return true}catch(e){report(e.message)}finally{wait(false)}
 }
 return <section className="panel pad">
      <h3>
        <MessagesSquare/> Fan chat <small className="ml-auto">{status==='Live'?'Online':status}</small>
      </h3>
      <div className="log" ref={ref} role="log">{!messages.length&&<p className="empty">Start the match conversation.</p>}{messages.map(x=><div className="flex gap-2 my-4" key={x._id}>{avatar(x.name)}<div>
            <b>{x.name}</b> <small>{time(x.createdAt)}</small>
            <p>{x.text}</p></div>
        </div>)}</div>
 {busy&&<small>Checking message…</small>}{error&&<p role="alert">{error}</p>}<SignIn>
        <Composer send={send} busy={busy||status!=='Live'}/></SignIn>
    </section>
}
const prompts=['Who is the top scorer?','What is the current run rate?','Who has taken the most wickets?','How many boundaries have been scored?','How many runs are required to win?','What happened in the last over?']
export function Ask(){
 const {user}=useAuth(),{m}=useLiveData()
 return <Conversation key={m.matchCycleId+user?._id}/>
}
function Conversation(){
 const [log,add]=useState([]),[busy,wait]=useState(false),[error,report]=useState(''),ref=useBottom(log)
 async function send(question,retry=false){
 if(!retry)add(old=>[...old,{question}])
 wait(true);report('')
 try{const {data}=await api.post(path+'/ask',{question});add(old=>[...old,data]);return true}catch(e){report(e.message)}finally{wait(false)}
 }
 return <section className="panel pad">
      <div className="between">
        <h3>
          <Sparkles/> Ask the match</h3>
        <button className="icon" aria-label="Clear chat" disabled={busy} onClick={()=>{add([]);report('')}}>
          <Trash2/>
        </button>
      </div>
      <p className="muted">Answers use the current match scorecard.</p>
 <SignIn>
        <div className="flex flex-wrap gap-2 my-4">{prompts.map(q=><button key={q} className="suggest" disabled={busy} onClick={()=>send(q)}>{q}</button>)}</div>
 <div className="log" role="log" ref={ref}>{log.map((x,i)=><p key={i} className={'bubble '+(x.question?'mine':'')}>{x.question||x.answer}</p>)}{busy&&'Checking match data…'}</div>
 {error&&<p role="alert">{error} <button onClick={()=>send(log.at(-1).question,true)}>Retry</button></p>}<Composer ask send={send} busy={busy}/>
      </SignIn>
    </section>
}
