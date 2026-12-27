import axios from 'axios';
import { get, set } from 'idb-keyval';
import { useEffect, useState, useRef, useCallback } from 'react';
const url = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const wsURL = import.meta.env.VITE_WS_URL || url.replace(/^http/, 'ws').replace(/\/api\/?$/, '/ws');
if (import.meta.env.PROD && location.protocol === 'https:' && (!url.startsWith('https://') || !wsURL.startsWith('wss://'))) {
  document.getElementById('root').textContent = 'This site needs a secure API and WebSocket configuration.';
  throw Error('HTTPS and WSS required');
}
export const api = axios.create({
  baseURL: url,
  timeout: 15000
});
export const path = '/matches/demo';
api.interceptors.request.use((c)=>{
  const token = localStorage.getItem('token');
  if (token) c.headers.Authorization = 'Bearer ' + token;
  return c;
});
api.interceptors.response.use((r)=>r, (e)=>{
  const token = localStorage.getItem('token');
  if (token && e.response?.status === 401 && !e.config.url.includes('/auth/') &&
      e.config.headers.Authorization === 'Bearer ' + token) {
    window.dispatchEvent(new Event('expired'));
  }
  throw new Error(e.response?.data?.error || 'Network unavailable. Please retry.');
});

export function useLive(user) {
  const [m, match] = useState(), [balls, feed] = useState([]), [messages, chat] = useState([]), [summaries, summary] = useState([]), [board, rank] = useState([]), [profile, personal] = useState({
    history: []
  }), [status, connection] = useState('Connecting'), [error, problem] = useState('');
  const refresh = useRef(()=>{});
  const stream = useRef(null);
  const optedIn = useRef(false);
  const requestCommentary = useCallback(enabled => {
    optedIn.current = enabled;
    const ws = stream.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({type: 'ai_commentary', enabled}));
    }
  }, []);
  useEffect(()=>{
    let stopped = false, socket, timer, delay = 500, last = 0, cycle, initial = true, version = 0;
    personal({
      history: []
    });
    const fail = (e)=>{
      if (!stopped) problem(e.message);
    };
    async function auxiliary() {
      const id = ++version;
      try {
        const [leaders, stats] = await Promise.all([
          api.get(path + '/leaderboard'),
          user ? api.get(path + '/history') : null
        ]);
        if (!stopped && id === version) {
          rank(leaders.data);
          if (stats) personal(stats.data);
        }
      } catch (e) {
        fail(e);
      }
    }
    refresh.current = auxiliary;
    function save(data) {
      match(data);
      set('score', data).catch(()=>{});
    }
    function retry() {
      if (stopped) return;
      connection(navigator.onLine ? 'Reconnecting' : 'Offline');
      clearTimeout(timer);
      timer = setTimeout(start, delay + Math.random() * 250);
      delay = Math.min(15000, delay * 2);
    }
    async function start() {
      if (stopped) return;
      try {
        const { data } = await api.get(path);
        if (stopped) return;
        if (initial) {
          const cached = Number(localStorage.getItem('seq') || data.latestSequence);
          last = Number.isSafeInteger(cached) && cached >= 0 ? Math.min(cached, data.latestSequence) : data.latestSequence;
          initial = false;
        }
        if (cycle !== data.matchCycleId) {
          feed([]);
          summary([]);
          chat([]);
        }
        cycle = data.matchCycleId;
        save(data);
        const ws = socket = new WebSocket(wsURL + '?matchId=demo&since=' + last);
        let ready = false, pending = [], syncing = false;
        stream.current = ws;
        ws.onopen = () => {
          if (active() && optedIn.current) requestCommentary(true);
        };
        function active() {
          return !stopped && socket === ws && ws.readyState === 1;
        }
        async function sync(full) {
          if (syncing) return;
          syncing = true;
          try {
            do {
              const [state, history] = await Promise.all([
                api.get(path),
                full ? api.get(path + '/feed') : null
              ]);
              if (!active()) return;
              if (state.data.latestSequence < last) continue;
              if (state.data.matchCycleId !== cycle && !full) {
                full = true;
                continue;
              }
              cycle = state.data.matchCycleId;
              save(state.data);
              if (history) {
                const h = history.data;
                if (h.matchCycleId !== cycle || h.latestSequence < last) continue;
                feed(h.balls.filter((b)=>b.matchCycleId === cycle));
                chat(h.messages.filter((b)=>b.matchCycleId === cycle));
                summary(h.summaries.filter((b)=>b.matchCycleId === cycle));
                auxiliary();
              }
              break;
            }while (active())
          } catch (e) {
            if (active()) {
              fail(e);
              ws.close();
            }
          } finally{
            syncing = false;
            if (active()) for (const event of pending.splice(0))receive(event);
          }
        }
        function receive(e) {
          if (e.type === 'ball') {
            if (e.seq <= last) return;
            if (e.seq !== last + 1) {
              ws.close();
              return;
            }
            last = e.seq;
            localStorage.setItem('seq', String(last));
            if (ready) {
              if (e.matchCycleId !== cycle) {
                chat([]);
                summary([]);
                feed([]);
              }
              const {state: liveState, ...delivery} = e;
              feed((prev)=>[
                  delivery,
                  ...prev.filter((b)=>b.seq !== e.seq && b.matchCycleId === e.matchCycleId)
                ]);
              if (liveState && e.matchCycleId === cycle && !syncing) save(liveState);
              else sync(e.matchCycleId !== cycle);
            }
            return;
          }
          if (e.ready) {
            ready = true;
            connection('Live');
            delay = 500;
            problem('');
            sync(true);
            return;
          }
          if (!ready) {
            pending.push(e);
            return;
          }
          if (e.type === 'commentary') feed((prev)=>prev.map((b)=>b.seq === e.seq ? {
                ...b,
                commentary: e.commentary,
                quotaLimited: e.quotaLimited,
                commentaryStatus: e.commentaryStatus
              } : b));
          if (e.type === 'chat' && e.message.matchCycleId === cycle) chat((prev)=>[
              ...prev.filter((x)=>x._id !== e.message._id),
              e.message
            ].slice(-80));
          if (e.type === 'leaderboard') auxiliary();
          if (e.type === 'innings_summary' && e.matchCycleId === cycle) summary((prev)=>[
              ...prev.filter((x)=>x.innings !== e.innings),
              e
            ]);
        }
        ws.onmessage = (ev)=>{
          if (active()) {
            const e = JSON.parse(ev.data);
            if (syncing && e.type !== 'ball' && !e.ready) pending.push(e);
            else receive(e);
          }
        };
        ws.onclose = ()=>{
          if (socket === ws) retry();
        };
        ws.onerror = ()=>ws.close();
      } catch (e) {
        fail(e);
        retry();
      }
    }
    const online = ()=>{
      if (!socket || socket.readyState === 3) {
        clearTimeout(timer);
        start();
      }
    };
    const offline = ()=>{
      socket?.close();
      connection('Offline');
    };
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    get('score').then((data)=>{
      if (data && !stopped && !cycle) match(data);
    }).catch(()=>{});
    start();
    return ()=>{
      stopped = true;
      socket?.close();
      clearTimeout(timer);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, [
    user?._id
  ]);
  return {
    m,
    balls,
    messages,
    summaries,
    board,
    profile,
    status,
    error,
    requestCommentary,
    refresh: ()=>refresh.current(),
    clear: ()=>problem('')
  };
}
