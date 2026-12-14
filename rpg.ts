enum LabsRpgScreen {
    //% block="starter selection"
    Start,
    //% block="battle"
    Battle,
    //% block="victory"
    Win
}

enum LabsRpgStat {
    //% block="party size"
    Size,
    //% block="lead HP"
    Health,
    //% block="turn"
    Turn,
    //% block="opponent HP"
    Enemy,
    //% block="catch chance"
    Chance,
    //% block="incoming damage"
    Incoming
}

//% block="Creature RPG" color="#8B4C9E" icon="\uf1b0" weight=43
//% groups='["Setup", "Map", "Encounters", "Party"]'
namespace labsRpg {
    export class Creature {
        constructor(public name: string, public art: Image, public element: LabsElement,
            public move: string, public strength: number) {}
    }

    export class Zone {
        constructor(public label: string, public x: number, public y: number,
            public w: number, public h: number, public action: () => void) {}
        contains(x: number, y: number) {
            return x >= this.x && x < this.x + this.w && y >= this.y && y < this.y + this.h
        }
    }

    export class Adventure {
        starters: Creature[] = []
        backgrounds: Image[] = []
        zones: Zone[] = []
        party: Creature[] = []
        life: number[] = []
        bag = labsInventory.create(2)
        scout: Sprite
        opponent: Creature
        enemyHP = 0
        enemyMax = 0
        base = 20
        every = 0
        heavy = 0
        round = 0
        wild = false
        page = 0
        next = 1
        cursor = 0
        busy = false
        flash = 0
        line1 = ""
        line2 = ""
        x = 0
        y = 0
        fromX = 0
        fromY = 0
        speed = 0
        startingHP = 24
        berries = 2
        chimes = 4
        healing = 14
        objective = ""
        winText = "Victory!"
        hit = 0
        caught: () => void
        won: () => void
        field: Image
        title = ""
        subtitle = ""
        active = false
        constructor() {}
    }

    // Only allocate a session when a project calls an RPG block.
    export function current(): Adventure {
        const data = game.currentScene().data
        if (!data["__labsRpg1"]) data["__labsRpg1"] = new Adventure()
        return data["__labsRpg1"]
    }

    /** Define a creature you can reuse as a starter or an opponent. Its element changes damage and its picture appears in menus. */
    //% blockId=labs_rpg_creature block="creature $name $art $element|move $move power $strength" group="Setup" weight=100 blockSetVariable=creature
    //% name.defl="Fern" art.shadow=screen_image_picker move.defl="Briar" strength.defl=5 strength.min=1
    export function creature(name: string, art: Image, element: LabsElement, move: string, strength: number): Creature {
        return new Creature(name, art, element, move, Math.max(1, Math.floor(strength)))
    }

    /** Add a choice to the starting menu before starting your adventure. The menu shows up to three creatures at once. */
    //% blockId=labs_rpg_starter block="add starter $buddy" group="Setup" weight=99
    //% buddy.shadow=variables_get buddy.defl=creature
    export function starter(buddy: Creature) {
        if (buddy && !current().active) current().starters.push(buddy)
    }

    /** Pick a background for a menu. Use a 160 by 120 picture and leave space for the creatures and buttons. */
    //% blockId=labs_rpg_backdrop block="set $view background to $picture" group="Setup" weight=96
    //% picture.shadow=screen_image_picker
    export function backdrop(view: LabsRpgScreen, picture: Image) { current().backgrounds[view] = picture }

    /** Set maximum health for both companions, the supplies at camp and the health each berry restores. Call before starting. */
    //% blockId=labs_rpg_supplies block="party HP $hp berries $berries heal $healing each chimes $chimes" group="Setup" weight=97
    //% hp.defl=24 berries.defl=2 healing.defl=14 chimes.defl=4 hp.min=1 berries.min=0 healing.min=1 chimes.min=0
    export function supplies(hp: number, berries: number, healing: number, chimes: number) {
        const r = current()
        if (r.active) return
        r.startingHP = Math.max(1, Math.floor(hp))
        r.berries = Math.max(0, Math.floor(berries))
        r.healing = Math.max(1, Math.floor(healing))
        r.chimes = Math.max(0, Math.floor(chimes))
    }

    /** Show a short task above the map. Change it after catching a creature or reaching a new part of the story. */
    //% blockId=labs_rpg_task block="show field goal $text" group="Map" weight=88
    //% text.defl="Find tall grass"
    export function goal(text: string) { current().objective = text }

    /** Block the scout from entering this rectangle. Coordinates start at the upper left. Leave a gap between walls for a bridge. */
    //% blockId=labs_rpg_wall block="field wall x $x y $y width $w height $h" group="Map" weight=89
    //% x.defl=40 y.defl=30 w.defl=16 h.defl=16
    export function wall(x: number, y: number, w: number, h: number) {
        current().zones.push(new Zone("", x, y, w, h, null))
    }

    /** Inside this rectangle show the prompt and run these blocks when A is pressed. The first matching prompt wins. */
    //% blockId=labs_rpg_zone block="on A in $label|x $x y $y width $w height $h" group="Map" weight=90 handlerStatement=1
    //% label.defl="Search grass" x.defl=40 y.defl=30 w.defl=32 h.defl=20
    export function area(label: string, x: number, y: number, w: number, h: number, action: () => void) {
        current().zones.push(new Zone(label, x, y, w, h, action))
    }

    /** Display two short lines and return to exploration when the player presses A or B. */
    //% blockId=labs_rpg_say block="field message $first|$second" group="Map" weight=87
    //% first.defl="Welcome!" second.defl="Explore the meadow."
    export function say(first: string, second: string) {
        const r = current()
        if (r.page == 1) message(r, first, second, 1)
    }

    /** Restore both companions and refill berries and chimes. Losing a battle also returns the scout to camp. */
    //% blockId=labs_rpg_rest block="rest and refill at camp" group="Party" weight=85
    export function rest() {
        const r = current()
        if (r.page != 1) return
        recover(r)
        message(r, "Fully rested!", r.berries + " berries and " + r.chimes + " chimes.", 1)
    }

    /** Read a party or battle number. Battle numbers return zero while exploring. */
    //% blockId=labs_rpg_stat block="RPG $value" group="Party" weight=84
    export function stat(value: LabsRpgStat): number {
        const r = current()
        if (value == LabsRpgStat.Size) return r.party.length
        if (value == LabsRpgStat.Health) return r.life.length ? r.life[0] : 0
        if (r.page != 2 && !(r.page == 3 && r.next == 2)) return 0
        if (value == LabsRpgStat.Turn) return r.round
        if (value == LabsRpgStat.Enemy) return r.enemyHP
        if (value == LabsRpgStat.Chance) return chance(r)
        return incoming(r)
    }

    /** Get the lead companion. Use it with next starter to choose a different creature for each grass patch. */
    //% blockId=labs_rpg_lead block="lead companion" group="Party" weight=83
    export function leader(): Creature { return current().party[0] }

    /** Count forward through the starter choices, wrapping around at the end. One gives the next creature after the lead. */
    //% blockId=labs_rpg_next block="starter $steps places after lead" group="Party" weight=82
    //% steps.defl=1
    export function nextStarter(steps: number): Creature {
        const r = current()
        const n = r.starters.length
        if (!n) return null
        return r.starters[((r.starters.indexOf(r.party[0]) + Math.floor(steps)) % n + n) % n]
    }

    /** Start a wild battle while exploring. Hits leave at least one HP. A chime can recruit a second companion, with a guaranteed catch at one HP. */
    //% blockId=labs_rpg_wild block="meet wild $buddy HP $hp hit $hit|catch at full HP $base percent" group="Encounters" weight=95
    //% buddy.shadow=variables_get buddy.defl=creature hp.defl=15 hit.defl=4 base.defl=20 hp.min=1 hit.min=0 base.min=0 base.max=100
    export function wild(buddy: Creature, hp: number, hit: number, base: number) {
        const r = current()
        if (r.page != 1 || !buddy) return
        if (r.party.length >= 2) { say("Your party is full.", r.objective); return }
        r.base = base
        begin(r, buddy, hp, hit, true)
    }

    /** Fight a guardian instead of catching it. A heavy hit replaces every Nth attack. Use zero for N to disable heavy hits. */
    //% blockId=labs_rpg_boss block="challenge $buddy HP $hp hit $hit|every $every turns hit $heavy" group="Encounters" weight=94
    //% buddy.shadow=variables_get buddy.defl=creature hp.defl=32 hit.defl=6 every.defl=3 heavy.defl=10 hp.min=1 hit.min=0 every.min=0 heavy.min=0
    export function guardian(buddy: Creature, hp: number, hit: number, every: number, heavy: number) {
        const r = current()
        if (r.page != 1 || !buddy) return
        r.every = Math.max(0, Math.floor(every))
        r.heavy = Math.max(0, Math.floor(heavy))
        begin(r, buddy, hp, hit, false)
    }


    /** Run after a successful catch. Set the next goal or show a hint for the new party. */
    //% blockId=labs_rpg_caught block="when a companion joins" group="Encounters" weight=93
    export function onCaught(handler: () => void) { current().caught = handler }

    /** Run when the guardian is defeated. Continue exploring or show an ending with the finish adventure block. */
    //% blockId=labs_rpg_won block="when guardian defeated" group="Encounters" weight=92
    export function onWin(handler: () => void) { current().won = handler }

    /** Celebrate the party with a short headline and ending. A starts a new game from this screen. */
    //% blockId=labs_rpg_finish block="finish adventure $headline|$ending" group="Encounters" weight=91
    //% headline.defl="Victory!" ending.defl="The valley is safe."
    export function finish(headline: string, ending: string) {
        const r = current()
        if (!r.active || !r.party.length) return
        r.winText = headline
        r.line1 = ending
        show(r, 4)
    }

    function show(r: Adventure, page: number) {
        r.page = page
        const speed = page == 1 ? r.speed : 0
        labs.moveWithFacing(r.scout, speed, speed)
        r.scout.setVelocity(0, 0)
    }

    function message(r: Adventure, first: string, second: string, after: number) {
        r.line1 = first
        r.line2 = second
        r.next = after
        show(r, 3)
    }

    function recover(r: Adventure) {
        for (let i = 0; i < r.party.length; i++) r.life[i] = r.startingHP
        labsInventory.clear(r.bag)
        labsInventory.add(r.bag, "Berry", null, r.berries)
        labsInventory.add(r.bag, "Chime", null, r.chimes)
        r.x = r.fromX
        r.y = r.fromY
        r.scout.setPosition(r.x, r.y)
    }

    function swap(r: Adventure): boolean {
        if (r.party.length < 2 || r.life[1] <= 0) return false
        r.party.reverse()
        r.life.reverse()
        r.cursor = 0
        return true
    }

    function begin(r: Adventure, buddy: Creature, hp: number, hit: number, wild: boolean) {
        r.opponent = buddy
        r.wild = wild
        r.enemyMax = Math.max(1, Math.floor(hp))
        r.enemyHP = r.enemyMax
        r.hit = Math.max(0, Math.floor(hit))
        r.round = 1
        r.cursor = 0
        show(r, 2)
        music.playTone(330, 65)
        music.playTone(494, 90)
    }

    export function chance(r: Adventure): number {
        return r.wild ? labs.catchPercent(r.enemyHP, r.enemyMax, r.base) : 0
    }

    export function incoming(r: Adventure): number {
        return !r.wild && r.every > 0 && r.round % r.every == 0 ? r.heavy : r.hit
    }

    export function damagePreview(r: Adventure): number {
        const buddy = r.party[0]
        const hit = labs.elementPower(buddy.strength, buddy.element, r.opponent.element)
        return Math.max(0, Math.min(hit, r.enemyHP - (r.wild ? 1 : 0)))
    }

    function flash(r: Adventure, side: number) {
        r.flash = side
        music.playTone(165, 65)
        pause(130)
        r.flash = 0
    }

    function counter(r: Adventure, summary: string) {
        const hit = incoming(r)
        r.life[0] = Math.max(0, r.life[0] - hit)
        flash(r, 1)
        r.round++
        if (r.life[0] > 0) message(r, summary, r.opponent.name + " hits for " + hit + " HP.", 2)
        else if (swap(r)) message(r, "A friend steps in!", r.party[0].name + " takes the lead.", 2)
        else {
            recover(r)
            message(r, "Back at camp. Full HP!", "Supplies refilled.", 1)
        }
    }

    function turn(r: Adventure) {
        if (r.cursor == 0) {
            const hit = damagePreview(r)
            if (!hit) { message(r, "It's ready to join!", "Use Chime to befriend.", 2); return }
            r.enemyHP -= hit
            flash(r, 2)
            if (r.enemyHP == 0) {
                show(r, 1)
                if (r.won) r.won()
                if (r.page == 1) message(r, "Guardian defeated!", r.objective, 1)
                music.playTone(523, 110)
                music.playTone(659, 110)
                music.playTone(784, 220)
            } else counter(r, r.party[0].move + " hits for " + hit + " HP.")
        } else if (r.cursor == 1) {
            if (!r.wild) {
                if (swap(r)) message(r, r.party[0].name + " steps up!", "Switching is free.", 2)
                else message(r, "No ready companion.", "Visit camp to recover.", 2)
            } else if (labsInventory.remove(r.bag, "Chime", 1)) {
                r.flash = 3
                music.playTone(784, 120)
                music.playTone(988, 180)
                r.flash = 0
                if (randint(1, 100) <= chance(r)) {
                    r.party.push(r.opponent)
                    r.life.push(r.startingHP)
                    show(r, 1)
                    if (r.caught) r.caught()
                    if (r.page == 1) message(r, r.party[1].name + " joined you!", r.objective, 1)
                } else counter(r, "The chime faded...")
            } else message(r, "No chimes. B to leave.", "Rest at camp.", 2)
        } else if (r.cursor == 2) {
            if (r.life[0] >= r.startingHP) message(r, "Already at full HP.", "Choose another move.", 2)
            else if (labsInventory.remove(r.bag, "Berry", 1)) {
                const amount = Math.min(r.healing, r.startingHP - r.life[0])
                r.life[0] += amount
                music.playTone(659, 120)
                counter(r, "Berry heals " + amount + " HP.")
            } else message(r, "No berries left.", "Rest at camp for more.", 2)
        } else show(r, 1)
    }

    function blocked(r: Adventure, x: number, y: number): boolean {
        for (const zone of r.zones) if (!zone.action && zone.contains(x, y)) return true
        return false
    }

    export function nearby(r: Adventure): Zone {
        for (const zone of r.zones) if (zone.action && zone.contains(r.x, r.y)) return zone
        return null
    }

    function walk(r: Adventure) {
        if (r.page != 1) return
        const x = Math.constrain(Math.round(r.scout.x), 0, screen.width - 1)
        const y = Math.constrain(Math.round(r.scout.y), 0, screen.height - 1)
        // Sweep each pixel so a fast scout cannot skip a thin wall.
        const dx = x > r.x ? 1 : -1
        const dy = y > r.y ? 1 : -1
        while (r.x != x && !blocked(r, r.x + dx, r.y)) r.x += dx
        while (r.y != y && !blocked(r, r.x, r.y + dy)) r.y += dy
        if (x != r.x || y != r.y || r.scout.x < 0 || r.scout.y < 0 || r.scout.x >= screen.width || r.scout.y >= screen.height)
            r.scout.setPosition(r.x, r.y)
    }

    function select(r: Adventure, step: number) {
        if (r.busy || (r.page != 0 && r.page != 2)) return
        const count = r.page == 0 ? r.starters.length : 4
        r.cursor = (r.cursor + step + 2 * count) % count
    }

    function button(r: Adventure, confirm: boolean) {
        if (r.busy) return
        r.busy = true
        if (r.page == 0 && confirm) {
            r.party.push(r.starters[r.cursor])
            recover(r)
            message(r, r.objective, "A to interact. B party.", 1)
        } else if (r.page == 1) {
            const zone = nearby(r)
            if (confirm && zone) zone.action()
            else show(r, 5)
        } else if (r.page == 2) {
            if (confirm) turn(r)
            else show(r, 1)
        } else if (r.page == 3) show(r, r.next)
        else if (r.page == 4 && confirm) game.reset()
        else if (r.page == 5) {
            if (confirm) swap(r)
            show(r, 1)
        }
        r.busy = false
    }

    /** Start once per scene after adding starters. The RPG draws the field and menus, moves the scout with arrows and listens to A and B. The starting point is camp. */
    //% blockId=labs_rpg_start block="start adventure $title $subtitle|field $field scout $picture|camp x $x y $y speed $speed" group="Setup" weight=95
    //% title.defl="Quest" subtitle.defl="The valley" field.shadow=screen_image_picker picture.shadow=screen_image_picker x.defl=30 y.defl=62 speed.defl=54
    export function start(title: string, subtitle: string, field: Image, picture: Image, x: number, y: number, speed: number) {
        const r = current()
        if (r.active || !r.starters.length) return
        r.active = true
        r.title = title
        r.subtitle = subtitle
        r.field = field
        r.fromX = Math.constrain(Math.round(x), 0, screen.width - 1)
        r.fromY = Math.constrain(Math.round(y), 0, screen.height - 1)
        r.speed = Math.constrain(speed, 1, 150)
        r.scout = sprites.create(picture, SpriteKind.Player)
        r.scout.setFlag(SpriteFlag.Invisible, true)
        r.scout.setFlag(SpriteFlag.Ghost, true)
        r.scout.setPosition(r.fromX, r.fromY)
        controller.left.addEventListener(ControllerButtonEvent.Pressed, () => select(r, -1))
        controller.right.addEventListener(ControllerButtonEvent.Pressed, () => select(r, 1))
        controller.up.addEventListener(ControllerButtonEvent.Pressed, () => select(r, -2))
        controller.down.addEventListener(ControllerButtonEvent.Pressed, () => select(r, 2))
        controller.A.addEventListener(ControllerButtonEvent.Pressed, () => button(r, true))
        controller.B.addEventListener(ControllerButtonEvent.Pressed, () => button(r, false))
        game.onUpdate(() => walk(r))
        game.onShade(() => drawAdventure(r))
    }
}
