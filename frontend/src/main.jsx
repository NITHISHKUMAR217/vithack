import React, {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createPortal} from 'react-dom';
import {motion} from 'framer-motion';
import {ResponsiveContainer,AreaChart,Area,XAxis,YAxis,Tooltip,CartesianGrid} from 'recharts';
import {ShieldCheck} from 'lucide-react';
import './tailwind.css';
import './styles.css';
import './app.mjs';

// Shared custom-element view keeps the offline demo and React application on
// the same interaction code. React enhances lifecycle animation and analytics.
function App(){
 const ref=useRef(null),[chart,setChart]=useState(null);
 useEffect(()=>{const listener=e=>{if(e.detail.data.length)e.detail.target.replaceChildren();setChart(e.detail);};const root=ref.current;root.addEventListener('warroom-chart',listener);return()=>root.removeEventListener('warroom-chart',listener);},[]);
 return <motion.div initial={{opacity:0}} animate={{opacity:1}} transition={{duration:.25}}>
  <war-room-app ref={ref}/>
  <span className="react-enhancement" title="React tactical companion"><ShieldCheck size={14}/></span>
  {chart?.target?.isConnected&&chart.data.length>0&&createPortal(<ResponsiveContainer width="100%" height={270}><AreaChart data={chart.data.map((b,i)=>({...b,battle:i+1}))} margin={{top:15,right:20,left:0,bottom:0}}><defs><linearGradient id="reactChartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#c4eb7b" stopOpacity={.35}/><stop offset="100%" stopColor="#c4eb7b" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#35462a" strokeDasharray="3 5"/><XAxis dataKey="battle" stroke="#a4b88d"/><YAxis domain={[0,100]} unit="%" stroke="#a4b88d"/><Tooltip contentStyle={{background:'#192314',border:'1px solid #688b44',color:'#dfedcf'}}/><Area type="monotone" dataKey="destruction" name="Destruction" stroke="#c4eb7b" fill="url(#reactChartFill)" strokeWidth={2}/></AreaChart></ResponsiveContainer>,chart.target)}
 </motion.div>;
}
createRoot(document.getElementById('root')).render(<App/>);
