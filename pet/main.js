'use strict';
const {app,BrowserWindow,Menu,Tray,ipcMain,screen,dialog}=require('electron');
const path=require('node:path'),fs=require('node:fs'),actions=require('./actions');
app.setName('Pocket Pet');
if(process.platform==='win32')app.setAppUserModelId('SPaDe.PocketPet');
const uid=path.join(app.getPath('appData'),'SPaDe','Pocket Pet');app.setPath('userData',uid);
let studio=null,pet=null,tray=null,origin=null,ending=false,delayedSave=null;
const blank=()=>({version:1,profile:{name:'Pocket Pet',style:'photo',photos:[],avatar:0,useStarter:true},settings:{auto:true,sound:false,size:148},position:null});
let state=blank();
const sizePresets=[['Tiny',108],['Small',148],['Medium',196],['Large',320],['XL',480]];
function validSize(width){return Number.isInteger(width)&&width>=64&&width<=800;}
function imageURL(s){return typeof s==='string'&&s.length<1800000&&s.startsWith('data:image/png;base64,');}
function valid(p){return p&&typeof p.name==='string'&&p.name.length<=30&&['photo','pixel'].includes(p.style)&&Array.isArray(p.photos)&&p.photos.length<=8&&Number.isInteger(p.avatar)&&p.avatar>=0&&p.avatar<Math.max(1,p.photos.length)&&p.photos.every(f=>f&&[f.source,f.cut].every(imageURL)&&f.points&&['base','tip','nose'].every(k=>Array.isArray(f.points[k])&&f.points[k].length===2&&f.points[k].every(v=>Number.isFinite(v)&&v>=0&&v<=1))&&f.desc&&Array.isArray(f.desc.pal)&&f.desc.pal.every(c=>Array.isArray(c)&&c.length===3&&c.every(n=>Number.isInteger(n)&&n>=0&&n<=255)));}
function load(){try{const v=JSON.parse(fs.readFileSync(path.join(uid,'companion.json'),'utf8'));if(v.version===1&&valid(v.profile)){state.profile=v.profile;if((v.profile.useStarter||!v.profile.photos.length)&&v.profile.name==='Maple')state.profile.name='Pocket Pet';if(!v.profile.photos.length && v.profile.useStarter===undefined){state.profile.style='photo';state.profile.useStarter=true;}state.settings={auto:v.settings?.auto!==false,sound:v.settings?.sound===true,size:validSize(v.settings?.size)?v.settings.size:148};if(v.position&&Number.isFinite(v.position.x)&&Number.isFinite(v.position.y))state.position=v.position;}}catch(e){if(e.code!=='ENOENT')console.error('Saved pet could not be loaded:',e.message);}}
function save(){fs.mkdirSync(uid,{recursive:true});const file=path.join(uid,'companion.json');fs.writeFileSync(file+'.tmp',JSON.stringify(state));fs.renameSync(file+'.tmp',file);}
function saveSettings(){clearTimeout(delayedSave);delayedSave=setTimeout(()=>{try{save();}catch(e){dialog.showErrorBox('Could not save pet settings',e.message);}},250);}
const opts={preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true};
function protect(win){win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());}
function openStudio(){
  if(studio){if(studio.isMinimized())studio.restore();studio.show();studio.focus();return;}
  studio=new BrowserWindow({title:'Pocket Pet',width:940,height:776,minWidth:720,minHeight:535,backgroundColor:'#101215',autoHideMenuBar:true,show:false,icon:path.join(__dirname,'assets/icon.png'),webPreferences:opts});protect(studio);studio.setMenu(null);
  studio.once('ready-to-show',()=>{if(studio){studio.show();studio.focus();}});studio.on('closed',()=>{studio=null;if(!pet&&!ending)app.quit();});studio.loadFile(path.join(__dirname,'studio.html'));
}
function focusStudio(control){
  openStudio();
  const send=()=>studio?.webContents.send('companion',{type:control});
  if(studio.webContents.isLoadingMainFrame())studio.webContents.once('did-finish-load',send);
  else send();
}
let splash;
function showLaunchLogo(){
  splash=new BrowserWindow({width:320,height:152,frame:false,resizable:false,skipTaskbar:true,
    show:false,center:true,backgroundColor:'#101215',title:'Pocket Pet',icon:path.join(__dirname,'assets/icon.png'),
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
  splash.once('ready-to-show',()=>{
    splash?.showInactive();
    setTimeout(()=>{if(splash&&!splash.isDestroyed())splash.close();},1250);
  });
  splash.on('closed',()=>{splash=null;});
  splash.loadFile(path.join(__dirname,'launch.html'));
}
function bounds(){let width=state.settings.size,height=Math.round(width*160/196);const primary=screen.getPrimaryDisplay().workArea;
  let x=state.position?.x??(primary.x+primary.width-width-35),y=state.position?.y??(primary.y+primary.height-height-26);
  const area=screen.getDisplayNearestPoint({x:Math.round(x+width/2),y:Math.round(y+height/2)}).workArea;
  return {x:Math.round(Math.max(area.x,Math.min(x,area.x+area.width-width))),y:Math.round(Math.max(area.y,Math.min(y,area.y+area.height-height))),width,height};}
function push(data){if(pet&&!pet.isDestroyed())pet.webContents.send('companion',data);}
function showPet(){
  if(pet){pet.setTitle('Pocket Pet');pet.showInactive();push({type:'profile',state});return;}
  pet=new BrowserWindow({...bounds(),title:'Pocket Pet',icon:path.join(__dirname,'assets/icon.png'),frame:false,transparent:true,hasShadow:false,resizable:false,maximizable:false,minimizable:false,fullscreenable:false,skipTaskbar:true,alwaysOnTop:true,show:false,backgroundColor:'#00000000',webPreferences:{...opts,backgroundThrottling:false}});protect(pet);pet.setMenu(null);pet.setAlwaysOnTop(true,'floating');pet.once('ready-to-show',()=>pet?.showInactive());
  pet.on('closed',()=>{pet=null;origin=null;});pet.loadFile(path.join(__dirname,'pet.html'));
}
function setPref(k,v){state.settings[k]=v;if(k==='sound')studio?.webContents.send('companion',{type:'sound',enabled:v});if(k==='size'){
  if(pet)pet.setBounds(bounds());
  studio?.webContents.send('companion',{type:'size',width:v});
}push({type:'settings',settings:state.settings});saveSettings();}
function menu(){
  let items=[{label:'Customize pet…',click:openStudio}];
  if(pet){items.push({type:'separator'},{label:'Reactions',submenu:Object.entries(actions).filter(([k])=>k!=='idle').map(([k,[label]])=>({label:k==='sleep'?'Nap / Wake up':label,click:()=>push({type:'action',action:k})}))},
    {label:'Give a treat',click:()=>push({type:'action',action:'eat'})},{label:'Automatic reactions',type:'checkbox',checked:state.settings.auto,click:i=>setPref('auto',i.checked)},{label:'Bark sound',type:'checkbox',checked:state.settings.sound,click:i=>setPref('sound',i.checked)},
    {label:'Size',submenu:[
      ...sizePresets.map(([label,width])=>({label:label+' · '+width+' px',type:'checkbox',checked:width===state.settings.size,click:()=>setPref('size',width)})),
      {type:'separator'},{label:'Custom size…',click:()=>{
        openStudio();
        const focusSize=()=>studio?.webContents.send('companion',{type:'focus-size'});
        if(studio.webContents.isLoadingMainFrame())studio.webContents.once('did-finish-load',focusSize);
        else focusSize();
      }}
    ]},{label:'Move to this screen',click:()=>{const a=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;state.position={x:a.x+a.width-state.settings.size-30,y:a.y+a.height-Math.round(state.settings.size*160/196)-22};pet.setBounds(bounds());saveSettings();}});}
  items.push({type:'separator'},{label:'Quit Pocket Pet',click:()=>app.quit()});return Menu.buildFromTemplate(items);
}
ipcMain.handle('reaction-bytes',async(e,action)=>{
  if(e.sender!==studio?.webContents && e.sender!==pet?.webContents)throw Error('Unknown window.');
  if(!Object.hasOwn(actions,action)||['idle','wag','sleep'].includes(action))throw Error('Unknown reaction.');
  return fs.promises.readFile(path.join(__dirname,'assets','reactions',action+'.webp'));
});
ipcMain.handle('nap-bytes',async e=>{
  if(e.sender!==studio?.webContents && e.sender!==pet?.webContents)throw Error('Unknown window.');
  return fs.promises.readFile(path.join(__dirname,'assets','Pocket-Pet-Nap.webp'));
});
ipcMain.on('nap-setup',e=>{if(e.sender===pet?.webContents)focusStudio('focus-nap');});
ipcMain.handle('resize-pet',(e,width)=>{
  if(e.sender!==studio?.webContents||!validSize(width))throw Error('Choose a width from 64 to 800 pixels.');
  if(width!==state.settings.size)setPref('size',width);
  return width;
});
ipcMain.handle('read-state',e=>{if(e.sender===studio?.webContents||e.sender===pet?.webContents)return state;});
ipcMain.handle('launch',(e,p)=>{if(e.sender!==studio?.webContents||!valid(p))throw Error('The pet profile is invalid. Reimport the affected photo.');const prev=state.profile;state.profile=p;try{save();}catch(err){state.profile=prev;throw err;}showPet();studio.hide();});
ipcMain.on('hover',(e,on)=>{if(e.sender===pet?.webContents&&!origin)pet.setIgnoreMouseEvents(!on,{forward:true});});
ipcMain.on('menu',e=>{if(e.sender===pet?.webContents)menu().popup({window:pet});});
ipcMain.on('drag',(e,phase)=>{if(e.sender!==pet?.webContents)return;if(phase==='start'){const pos=pet.getPosition();origin={cursor:screen.getCursorScreenPoint(),x:pos[0],y:pos[1]};}
  if(origin&&phase==='move'){const p=screen.getCursorScreenPoint();pet.setPosition(origin.x+p.x-origin.cursor.x,origin.y+p.y-origin.cursor.y);}
  if(origin&&phase==='end'){origin=null;const [x,y]=pet.getPosition();if(x!==state.position?.x||y!==state.position?.y){state.position={x,y};pet.setBounds(bounds());saveSettings();}}});
if(process.platform==='win32'&&!app.requestSingleInstanceLock())app.quit();else{
  app.on('second-instance',()=>{if(app.isReady())openStudio();});
  app.whenReady().then(()=>{load();tray=new Tray(path.join(__dirname,'assets',process.platform==='win32'?'icon.ico':'icon.png'));tray.setToolTip('Pocket Pet');tray.on('click',openStudio);tray.on('right-click',()=>tray.popUpContextMenu(menu()));showLaunchLogo();showPet();
    screen.on('display-removed',()=>{if(pet)pet.setBounds(bounds());});});
  app.on('before-quit',()=>{ending=true;if(delayedSave){clearTimeout(delayedSave);try{save();}catch{}}});
  app.on('window-all-closed',()=>app.quit());
}
