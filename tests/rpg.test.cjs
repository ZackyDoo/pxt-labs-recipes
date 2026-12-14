const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const { compileProgram } = require('./compiler-host.cjs');

test('the RPG example and every RPG block decompile as editable blocks', async () => {
    const {options,result} = await compileProgram(read('examples/creature-demo.ts') + `
labsRpg.wall(60,20,3,12)
labsRpg.backdrop(LabsRpgScreen.Win, meadow)
let buddy = labsRpg.leader()
labsRpg.rest()
`);
    assert.ok(result.success, JSON.stringify(result.diagnostics));
    const info = pxtc.getBlocksInfo(pxtc.getApiInfo(result.ast,options.jres));
    const out = pxtc.decompiler.decompileToBlocks(info,result.ast.getSourceFile('main.ts'),{snippetMode:false});
    assert.ok(out.success, JSON.stringify(out.diagnostics));
    const xml = out.outfiles['main.blocks'];
    assert.doesNotMatch(xml, /typescript_statement|typescript_expression/);
    for (const b of info.blocks.filter(b=>b.namespace === 'labsRpg')) {
        assert.ok(xml.includes('type="'+b.attributes.blockId+'"'), b.qName);
    }
});

const source = ['recipes.ts','libs/inventory/inventory.ts','rpg.ts'].map(read).join('\n');
const js = ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2017}}).outputText;
function gameSession() {
    const scene = {data:{}}, buttons = {}, updates = [];
    const controller = {};
    for (const key of ['A','B','left','right','up','down']) {
        controller[key] = {isPressed:()=>false,addEventListener:(e,f)=>buttons[key]=f};
    }
    const c = vm.createContext({
        controller, Math:Object.assign(Object.create(Math),{constrain:(x,a,b)=>Math.max(a,Math.min(b,x))}),
        game:{currentScene:()=>scene,onShade:()=>{},onUpdate:f=>updates.push(f),runtime:()=>1},
        sprites:{Flag:{Destroyed:1},create:()=>({data:{},setFlag(){},setPosition(x,y){this.x=x;this.y=y},setVelocity(){}})},
        SpriteKind:{Player:0},SpriteFlag:{},ControllerButtonEvent:{Pressed:0},
        screen:{width:160,height:120},image:{create:()=>({})},music:{playTone(){}},pause(){},randint:()=>100
    });
    vm.runInContext('Array.prototype.removeAt = function(i){this.splice(i,1)}',c);
    vm.runInContext(js,c);
    assert.deepEqual(Object.keys(buttons), []);
    const api=c.labsRpg;
    const roster=[0,1,2].map(i=>api.creature('Buddy'+i,{},i,'Move',5));
    roster.forEach(b=>api.starter(b));
    api.supplies(24,2,14,4);
    api.start('Test','Test',{}, {},30,62,54);
    return {api,roster,r:api.current(),buttons,inventory:c.labsInventory,walk:(x,y)=>{
        api.current().scout.setPosition(x,y);
        updates.forEach(f=>f());
    }};
}

for (const starter of [0,1,2]) test('party and guardian loop from starter '+starter,()=>{
    const {api,roster,r,buttons:b,inventory}=gameSession();
    for(let i=0;i<starter;i++) b.right();
    b.A(); b.A();
    assert.equal(api.leader(),roster[starter]);
    let caught=0,won=0;
    api.onCaught(()=>caught++);
    api.onWin(()=>{won++;api.finish('Done','Success')});
    api.wild(api.nextStarter(1),15,4,20);
    b.right();b.A();b.A();
    assert.equal(caught,0);
    assert.equal(inventory.count(r.bag,'Chime'),3);
    b.left();b.A();b.A();
    assert.equal(r.enemyHP,5);
    b.A();b.A();
    assert.equal(api.chance(r),100);
    b.right();b.A();b.A();
    assert.equal(caught,1);
    assert.equal(r.party.length,2);
    b.B();b.A();
    assert.equal(api.leader(),roster[(starter+1)%3]);
    assert.equal(r.life[1],12);
    api.rest();b.A();
    assert.equal(r.life[1],24);
    api.guardian(roster[0],32,6,3,10);
    if (r.party[0].element===1 || r.party[1].element===2) {
        b.right();b.A();b.A();
    }
    for(let i=0;i<15 && r.page===2;i++){
        assert.equal(api.incoming(r),r.round%3?6:10);
        b.A();
        if(r.page===3)b.A();
    }
    assert.equal(won,1);
    assert.equal(r.page,4);
});

test('walls, interaction prompts, berry use and defeat recovery',()=>{
    const {api,roster,r,buttons:b,inventory,walk}=gameSession();
    api.wall(40,0,10,80);
    api.area('Duel',20,50,20,20,()=>api.guardian(roster[0],60,5,2,30));
    b.A();b.A();
    walk(60,62);
    assert.equal(r.x,39);
    b.A();
    assert.equal(r.page,2);
    b.down();b.A();b.A();
    assert.equal(inventory.count(r.bag,'Berry'),2);
    assert.equal(r.round,1);
    b.up();b.A();b.A();
    assert.equal(r.life[0],19);
    b.down();b.A();b.A();
    assert.equal(r.page,1);
    assert.equal(r.life[0],24);
    assert.equal(inventory.count(r.bag,'Berry'),2);
    assert.equal(r.x,30);
});
