import {api,path} from './live'
import {useState,useRef,useEffect} from 'react'
import {Link,useParams,Navigate} from 'react-router-dom'
import {BarChart,Bar,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {ArrowUp,Radio,Sparkles} from 'lucide-react'
import {Flag,Connection,Loading,Result,useLiveData,overs,rate,time} from './common'
import {Predictions,Board,Chat,Ask} from './Panels'
function Score(){
 const {m,status}=useLiveData(),{cards,result}=m.simulatorState,c=cards.at(-1),i=m.currentInnings-1
 const left=120-c.legal,need=Math.max(0,m.target-c.runs),bowler=c.bowling[Math.floor(c.legal/6)%5]
 return <>
      <div className="between matchHead">
        <div>
          <h2>{m.teams.join(' vs ')}</h2>
          <small>T20 · Simulation · {m.venue}</small></div>
        <Connection/>
      </div>
 <section className="score">
        <div className="between">
          <div className="flex gap-3 items-center">
            <Flag i={i}/>
            <b>{m.teams[i]}</b>
            <span>{i?'2nd':'1st'} innings</span>
          </div>
          <b className="live">
            <i/>{status==='Live'?'LIVE':status}</b>
        </div>
 <div className="scoreRow">
          <div aria-live="polite" aria-atomic="true">
            <strong>{c.runs}/{c.wickets}</strong> ({overs(c.legal)} ov)</div>
          <div className="rates">CRR <b>{rate(c.runs,c.legal)}</b>{m.target&&<> Target <b>{m.target}</b></>}{i===1&&m.matchStatus==='live'&&<> RRR <b>{rate(need,left)}</b></>}</div>
        </div>
 <p>{result||(i?'Australia need '+need+' runs from '+left+' balls':m.matchStatus==='break'?'Innings break · Australia need '+m.target:m.toss)}{c.freeHit&&' · Free hit'}</p>
 <div className="recent">
          <span>Last six</span>{c.recent.map((k,n)=><Result key={n} k={k}/>)}{!c.recent.length&&'Waiting for play'}</div>
      </section>
 {m.matchStatus==='live'&&<div className="players panel">
        <div>{[c.striker,c.partner].map((j,n)=><div key={j} className="between">
            <b>{c.batting[j].name}{!n?' *':''}</b>
            <span>{c.batting[j].runs} ({c.batting[j].balls})</span>
          </div>)}</div>
        <div>
          <small>Partnership</small>
          <b>{c.partnership} ({c.pairBalls})</b></div>
        <div>
          <small>{c.overs.at(-1)?.complete?'Next bowler':'Bowler'}</small>
          <b>{bowler.name} · {bowler.wickets}/{bowler.runs} ({overs(bowler.balls)})</b>
        </div>
      </div>}
 </>
}
function Commentary(){
 const {balls,requestCommentary}=useLiveData(),top=useRef(),[updates,count]=useState(0)
 useEffect(()=>{
 if(top.current?.getBoundingClientRect().top<0)count(n=>n+1)
 const reset=()=>{if(top.current?.getBoundingClientRect().top>=0)count(0)}
 window.addEventListener('scroll',reset)
 return ()=>window.removeEventListener('scroll',reset)
 },[balls[0]?.seq])
 const [ai, setAi] = useState(false)
 const latest = balls.find(ball => ball.commentaryStatus !== 'pending')
 useEffect(() => {
   if (!ai) return
   requestCommentary(true)
   return () => requestCommentary(false)
 }, [ai, requestCommentary])
 return <section className="panel pad" ref={top}>
      <div className="between flex-wrap">
        <h3><Radio size={18}/> Ball by ball</h3>
        <button className="ai-option" role="switch" aria-checked={ai}
          aria-label="AI commentary" onClick={()=>setAi(value=>!value)}>
          <Sparkles size={16}/> AI commentary
          <span className="ai-track" aria-hidden="true"/>
          <span>{ai?'On':'Off'}</span>
        </button>
      </div>
      {ai && <small role="status">{latest?.quotaLimited
        ? 'AI usage limit reached. Showing standard commentary until AI is available again.'
        : 'AI updates start with the next ball. A sparkle marks each AI line.'}</small>}
 {!!updates&&<button className="btn float" onClick={()=>{top.current.scrollIntoView();count(0)}}>
        <ArrowUp size={16}/> New updates ({updates})</button>}
 {!balls.length&&<p className="empty">Waiting for the first delivery.</p>}
 {balls.map(b=><article className="delivery" key={b.seq}>
        <div>
          <b>{b.over-1}.{b.ballNumber}</b>
          <small>Inn {b.innings}</small></div>
        <Result k={b.deliveryType}/>
        <div>
          <div className="between">
            <b>{b.bowler} to {b.batsman}</b>
            <small>{time(b.timestamp)}</small></div>
          <p>{ai && b.commentaryStatus==='gemini' ? <><Sparkles className="ai-line" aria-label="AI commentary" size={14}/>{b.commentary}</> :
            b.standardCommentary || (b.isWicket?'Wicket!':b.totalRuns+' run(s)')}</p></div>
      </article>)}</section>
}
function Table({headers,children}){
 return <div className="scroll">
      <table>
        <thead>
          <tr>{headers.split('|').map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
}
function PreviousMatch(){
 const [summaries,set]=useState([]),[error,report]=useState(''),[busy,wait]=useState(false)
 async function load(){
 wait(true);report('')
 try{set((await api.get(path+'/summaries')).data)}catch(e){report(e.message)}finally{wait(false)}
 }
 return <details className="panel pad" onToggle={e=>{if(e.currentTarget.open)load()}}>
 <summary>Previous match highlights</summary>
 {error&&<p role="alert">{error}</p>}
 {busy?'Loading…':!summaries.length?'No completed summary available yet.':summaries.map(s=><div key={s.innings}>
 <h4>Innings {s.innings}</h4>{s.highlights.map(line=><p key={line}>{line}</p>)}
 </div>)}
 </details>
}
function Scorecard(){
 const {m}=useLiveData()
 return <>{m.simulatorState.cards.map((c,i)=><article className="panel pad mb-4" key={i}>
        <h3>{m.teams[i]} · {c.runs}/{c.wickets} ({overs(c.legal)})</h3>
 <Table headers="Batter|Status|R|B|4s|6s|SR">{c.batting.map((a,n)=><tr key={a.name}>
            <td>{a.name}</td>
            <td>{a.out||([c.striker,c.partner].includes(n)?'Not out':'Did not bat')}</td>
            <td>{a.runs}</td>
            <td>{a.balls}</td>
            <td>{a.fours}</td>
            <td>{a.sixes}</td>
            <td>{rate(a.runs,a.balls,100)}</td>
          </tr>)}</Table>
 <p className="my-3">Extras <b>{c.extras}</b> · Total <b>{c.runs}/{c.wickets}</b> · Run rate {rate(c.runs,c.legal)}</p>
 <Table headers="Bowler|O|R|W|Econ">{c.bowling.map(p=><tr key={p.name}>
            <td>{p.name}</td>
            <td>{overs(p.balls)}</td>
            <td>{p.runs}</td>
            <td>{p.wickets}</td>
            <td>{rate(p.runs,p.balls)}</td>
          </tr>)}</Table>
 <h4>Fall of wickets</h4>
        <p className="muted">{c.fall.join(' · ')||'No wickets yet'}</p>
 <h4>Runs by over</h4>{c.overs.length>0&&<ResponsiveContainer width="100%" height={145}>
          <BarChart data={c.overs}>
            <XAxis dataKey="number" stroke="var(--muted)" fontSize={12}/>
            <YAxis width={30} stroke="var(--muted)" fontSize={12}/>
            <Tooltip contentStyle={{background:'var(--surface)',color:'var(--ink)'}}/>
            <Bar dataKey="runs" fill="var(--accent)" radius={[3,3,0,0]}/>
          </BarChart>
        </ResponsiveContainer>}
 {c.overs.slice(-3).map(o=><div className="recent flex-wrap" key={o.number}>Ov {o.number}{o.balls.map((k,n)=><Result key={n} k={k}/>)}<b>{o.runs} runs</b>
        </div>)}</article>)}<PreviousMatch/>
    </>
}
const tabs={commentary:['Commentary',Commentary],scorecard:['Scorecard',Scorecard],predictions:['Predictions',Predictions],leaderboard:['Leaderboard',Board],chat:['Fan chat',Chat],ask:['Ask AI',Ask]}
export default function Match(){
 const {m,summaries}=useLiveData(),{tab='commentary'}=useParams()
 if(!Object.hasOwn(tabs,tab))return <Navigate to="/match" replace/>
 if(!m)return <div className="wrap section">
      <Loading/></div>
 const Panel=tabs[tab][1]
 return <div className="wrap section centre">
      <Score/>
 {summaries.map(s=><details className="panel pad mt-3" key={s.innings}>
        <summary>{m.teams[s.innings-1]} innings highlights</summary>{s.highlights.map(h=><p key={h}>{h}</p>)}</details>)}
 <nav className="tabs">{Object.entries(tabs).map(([key,[name]])=><Link key={key} aria-current={tab===key?'page':undefined} to={'/match/'+key}>{name}</Link>)}</nav>
 <div className="columns">
        <div className="min-w-0">
          <Panel/></div>
        <aside>{tab==='predictions'?<Board/>:<Predictions compact/>}{tab!=='chat'&&<Chat/>}</aside>
      </div>
    </div>
}
