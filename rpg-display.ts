namespace labsRpg {
    function panel(x: number, y: number, w: number, h: number, color: number) {
        screen.fillRect(x+2, y, w-4, h, 15)
        screen.fillRect(x, y+2, w, h-4, 15)
        screen.fillRect(x+1, y+1, w-2, h-2, 15)
        screen.fillRect(x+2, y+2, w-4, h-4, color)
    }

    function text(s: string, x: number, y: number, c: number) {
        screen.print(s, x, y, c, image.font5)
    }

    function center(s: string, x: number, y: number, c: number) {
        text(s, x - s.length * 3, y, c)
    }

    function glint(x: number, y: number) {
        screen.fillRect(x-1, y, 3, 1, 1)
        screen.fillRect(x, y-2, 1, 5, 5)
        screen.setPixel(x, y, 1)
    }

    function portrait(buddy: Creature, x: number, y: number, big: boolean) {
        const pic = buddy.art
        const scale = big && pic.width <= 32 && pic.height <= 23 ? 2 : 1
        const w = Math.min(big ? 66 : 42, pic.width * scale)
        const h = Math.min(big ? 46 : 23, pic.height * scale)
        screen.blit(x - (w >> 1), y - h, w, h, pic, 0, 0, pic.width, pic.height, true, false)
    }

    function card(buddy: Creature, hp: number, max: number, x: number, y: number) {
        panel(x, y, 76, 26, 1)
        text(buddy.name.substr(0, 7), x+5, y+4, 15)
        screen.fillRect(x+49, y+3, 23, 7, 15)
        const kind = buddy.element
        center(kind == 0 ? "FIR" : kind == 1 ? "LEA" : "WTR", x+61, y+4, kind == 0 ? 2 : kind == 1 ? 7 : 9)
        const ratio = hp / max
        screen.fillRect(x+5, y+14, 48, 6, 15)
        screen.fillRect(x+6, y+15, Math.round(46*ratio), 4, ratio > 0.5 ? 11 : ratio > 0.22 ? 4 : 2)
        text("" + hp, x+55, y+14, 15)
    }

    function option(r: Adventure, i: number, s: string) {
        const x = 3 + (i%2)*77
        const y = 91 + Math.idiv(i,2)*13
        const on = r.cursor == i
        screen.fillRect(x, y, 76, 12, on ? 5 : 12)
        text((on ? ">" : " ") + s.substr(0, 11), x+2, y+3, on ? 15 : 1)
    }

    function battle(r: Adventure, t: number) {
        if (r.flash != 2 || t%2 == 0) portrait(r.opponent, 119, 51+Math.idiv(t,4)%2, true)
        if (r.flash != 1 || t%2 == 0) portrait(r.party[0], 37, 79+Math.idiv(t,4)%2, true)
        if (r.flash == 3) {
            for (let j=0; j<7; j++) glint(93+(j*7+t)%49, 15+(j*17+t)%36)
        }
        card(r.opponent, r.enemyHP, r.enemyMax, 3, 3)
        card(r.party[0], r.life[0], r.startingHP, 81, 54)
        screen.fillRect(0, 81, 160, 39, 15)
        const next = incoming(r)
        center("Turn " + r.round + "   Incoming " + next + " HP", 80, 83, next > r.hit ? 2 : 1)
        option(r, 0, r.party[0].move.substr(0,7) + " " + damagePreview(r))
        option(r, 1, r.wild ? "Chime " + chance(r) + "%" : "Swap")
        option(r, 2, "Berry x" + labsInventory.count(r.bag,"Berry"))
        option(r, 3, "Leave")
    }

    function fieldView(r: Adventure, t: number) {
        screen.drawImage(r.field, 0, 0)
        for (const zone of r.zones) {
            if (zone.action) glint(zone.x + (zone.w>>1), zone.y + (zone.h>>1) - 3 + t%3)
        }
        const step = r.scout.vx != 0 || r.scout.vy != 0 ? t%2 : 0
        screen.fillRect(r.x-5, r.y+5, 11, 2, 12)
        screen.drawTransparentImage(r.scout.image, r.x-(r.scout.width>>1), r.y-(r.scout.height>>1)-step)
        panel(2, 1, 102, 13, 15)
        text(r.objective.substr(0,15), 7, 5, 5)
        panel(109, 1, 49, 13, 15)
        text("B Party", 113, 5, 1)
        panel(2, 101, 156, 18, 15)
        const zone = nearby(r)
        center(zone ? "A  " + zone.label.substr(0,21) : "Explore the sparkles", 80, 107, 1)
    }

    function startMenu(r: Adventure, t: number) {
        if (r.title) {
            const title = r.title.substr(0,12)
            screen.printCenter(title, 10, 15, image.font8)
            screen.printCenter(title, 9, 5, image.font8)
        }
        panel(12, 34, 136, 13, 15)
        center(r.subtitle.substr(0,21), 80, 38, 1)
        const first = Math.idiv(r.cursor,3)*3
        const count = Math.min(3,r.starters.length-first)
        const kinds = ["Fire","Leaf","Water"]
        for (let i=0; i<count; i++) {
            const buddy = r.starters[first+i]
            const x = 80 + i*51 - Math.idiv((count-1)*51,2)
            const on = first+i == r.cursor
            panel(x-24, 50, 48, 43, on ? 5 : 1)
            portrait(buddy, x, 80-(on?t%3:0), false)
            center(buddy.name.substr(0,7), x, 83, 15)
            if (on) {
                screen.fillRect(x-5, 53, 10, 1, 15)
                screen.fillRect(x-3, 54, 6, 1, 15)
                screen.fillRect(x-1, 55, 2, 1, 15)
            }
        }
        const kind = r.starters[r.cursor].element
        screen.fillRect(0,93,160,27,12)
        center(kinds[kind]+" beats "+kinds[(kind+1)%3], 80, 97, 5)
        center("< > Choose    A Begin", 80, 109, 1)
    }

    export function drawAdventure(r: Adventure) {
        const t = Math.idiv(game.runtime(),115)
        const view = r.page == 3 ? r.next : r.page
        const bg = r.backgrounds[view == 4 ? 2 : view == 2 ? 1 : 0]
        screen.fill(8)
        if (bg) screen.drawImage(bg,0,0)
        if (view == 0) startMenu(r,t)
        else if (view == 4) {
            for (let i=0; i<14; i++) glint((i*17+t)%160, (i*31+t)%80)
            panel(7,7,146,27,15)
            center(r.winText.substr(0,23),80,13,5)
            center(r.line1.substr(0,23),80,23,1)
            portrait(r.party[0], r.party.length == 1 ? 80 : 39, 87-t%3, true)
            if (r.party.length > 1) portrait(r.party[1],121,87-t%3,true)
            center("A  New expedition",80,107,5)
        } else if (view == 5) {
            screen.drawImage(r.field,0,0)
            panel(6,4,148,112,15)
            center("FIELD PARTY",80,10,5)
            portrait(r.party[0],36,46,false)
            card(r.party[0],r.life[0],r.startingHP,62,23)
            if (r.party.length > 1) {
                portrait(r.party[1],36,76,false)
                card(r.party[1],r.life[1],r.startingHP,62,53)
            } else center("One open party slot",80,61,1)
            center("Berry "+labsInventory.count(r.bag,"Berry")+"   Chime "+labsInventory.count(r.bag,"Chime"),80,85,5)
            center(r.party.length>1 ? "A Swap    B Back" : "B Back",80,101,1)
        } else if (view == 2) battle(r,t)
        else fieldView(r,t)
        if (r.page == 3) {
            panel(1,81,158,39,1)
            text(r.line1.substr(0,24),7,88,15)
            text(r.line2.substr(0,24),7,99,15)
            text("A >",131,109,14)
        }
    }
}
