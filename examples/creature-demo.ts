let fern = labsRpg.creature("Fern", img`
    . . 7 7 . 7 7 .
    . . . 7 7 7 . .
    . . . . 7 . . .
    . . 7 7 7 7 7 .
    . 7 f 7 7 7 f 7
    . 7 7 7 2 7 7 7
    . . b 7 7 7 b .
    . . b . . . b .
`, LabsElement.Leaf, "Briar", 5)
let drop = labsRpg.creature("Drop", img`
    . . . 9 . . . .
    . . 9 9 9 . . .
    . 9 9 9 9 9 . .
    9 9 9 9 9 9 9 .
    9 f 9 9 9 f 9 .
    9 9 9 1 9 9 9 .
    . 8 9 9 9 8 . .
    . . 8 8 8 . . .
`, LabsElement.Water, "Wave", 5)
labsRpg.starter(fern)
labsRpg.starter(drop)
labsRpg.supplies(24, 2, 14, 4)
labsRpg.goal("Find a friend")
labsRpg.area("Search", 15, 34, 38, 40, function () {
    labsRpg.wild(labsRpg.nextStarter(1), 12, 3, 25)
})
labsRpg.area("Challenge", 106, 34, 38, 40, function () {
    if (labsRpg.stat(LabsRpgStat.Size) == 2) {
        labsRpg.guardian(drop, 20, 4, 3, 7)
    } else {
        labsRpg.say("Bring a friend!", "Try the left sparkle.")
    }
})
labsRpg.onCaught(function () {
    labsRpg.goal("Go right")
})
labsRpg.onWin(function () {
    labsRpg.finish("Victory!", "You did it together.")
})
let meadow = image.create(160, 120)
meadow.fill(7)
meadow.fillRect(15, 34, 38, 40, 6)
meadow.fillRect(106, 34, 38, 40, 8)
labsRpg.start("Meadow", "Choose a friend", meadow, img`
    . . 2 2 2 2 . .
    . 2 2 2 2 2 2 .
    2 2 2 2 2 2 2 2
    . 4 f 4 4 f 4 .
    . . 4 4 4 4 . .
    . 2 2 5 5 2 2 .
    . . 8 8 8 8 . .
    . . f . . f . .
`, 80, 56, 54)
