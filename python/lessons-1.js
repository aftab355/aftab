// Lesson format
//   steps: strings are teaching text; {c} is an example you can run; {q,code,o,a,w} is a quick prediction.
//   task:  do (brief), start (starter code), sol (reference), hints, checks [label, python].
//   Checks see g (variables), out, lines, src, need(), expect(), rerun(var=value, inputs=[...]).
const T = (s, ...v) => String.raw(s, ...v).replaceAll('\\`', '`');
const WORLDS = [];
WORLDS.push({ id: 'variables', day: 1, name: 'Variables', blurb: 'Store things, name them, do maths, print them.', items: [
{ id: 'v1', name: 'Your first variable', steps: [
  T`A program is a list of instructions. Python reads them from the top, one line at a time. \`print(...)\` shows something on the screen.`,
  { c: T`print("Hello")
print(42)` },
  T`Words need quotes round them. Numbers do not. A **variable** is a name you stick on a value so you can use it later. Read \`=\` as "gets", not "equals".`,
  { c: T`city = "Leeds"
year = 2026
print(city)
print(year)` },
  T`Give the same name a new value and the old one is gone.`,
  { q: 'What does this print?', code: T`lives = 3
lives = 2
print(lives)`, o: ['3', '2', '3 then 2', 'lives'], a: 1, w: 'The second line replaces 3 with 2 before print runs. print shows what the name holds, not the name itself.' },
 ], task: { do: T`Create a variable \`player\` holding any name you like (text) and a variable \`score\` holding \`50\`. Print \`player\`, then print \`score\`, on two separate lines.`,
  start: T`# Lines that start with # are notes. Python skips them.
`, sol: T`player = "Ada"
score = 50
print(player)
print(score)`,
  hints: ['You need four lines: two that store, two that print.', 'Text goes in quotes: player = "...". The number does not.', 'To print what a variable holds, write its name with no quotes: print(player)'],
  checks: [['player holds some text', T`v = need("player", str); assert v.strip(), "player is empty."`], ['score is the number 50', T`v = need("score", int); assert v == 50, "score is %r, not 50." % v`], ['Prints player, then score', T`assert lines == [str(g.get("player")).strip(), "50"], "Expected two lines: the player, then 50. Got: %s" % lines`]] } },

{ id: 'v2', name: 'Variable names', steps: [
  T`Names follow rules. Letters, digits and underscores only. No spaces, no dashes, and never a digit first.`,
  { c: T`high_score = 90
player2 = "Sam"
print(high_score, player2)` },
  T`A dash fails because Python reads \`high-score\` as "high minus score". Join words with underscores instead. This style is called **snake_case**, and it is what Python programmers use.`,
  T`Capitals matter: \`Score\` and \`score\` are two different variables. A few words such as \`class\`, \`if\`, \`for\` and \`True\` belong to Python and cannot be names.`,
  { q: 'Which of these is a legal name?', o: ['2nd_place', 'second-place', 'second_place', 'class'], a: 2, w: '2nd_place starts with a digit, second-place contains a minus sign, and class is taken by Python.' },
 ], task: { do: T`This program has three illegal names, so it will not run. Run it once to see what the error looks like. Then rename them to \`second_player\`, \`high_score\` and \`player_class\`, everywhere they appear.`,
  start: T`2nd_player = "Mo"
high-score = 90
class = "Mage"

print(2nd_player)
print(high-score)
print(class)`, sol: T`second_player = "Mo"
high_score = 90
player_class = "Mage"

print(second_player)
print(high_score)
print(player_class)`,
  hints: ['Each name appears twice: once where it is made, once where it is printed.', 'Line 1 becomes second_player = "Mo". Fix line 5 to match.'],
  checks: [['second_player is "Mo"', T`assert need("second_player") == "Mo"`], ['high_score is 90', T`assert need("high_score") == 90`], ['player_class is "Mage"', T`assert need("player_class") == "Mage"`], ['All three are printed', T`assert lines == ["Mo", "90", "Mage"], "Printed: %s" % lines`]] } },

{ id: 'v3', name: 'Numbers and maths', steps: [
  T`Python is a calculator. \`+\` and \`-\` are as you expect, \`*\` multiplies, \`/\` divides, \`**\` is "to the power of". Brackets go first.`,
  { c: T`print(3 + 4 * 2)
print((3 + 4) * 2)
print(7 / 2)
print(5 ** 2)` },
  T`Two more matter a lot. \`//\` divides and throws away the remainder. \`%\` gives you **only** the remainder. Together they split things into whole groups and leftovers.`,
  { c: T`eggs = 20
print(eggs // 6)   # full boxes
print(eggs % 6)    # eggs left over` },
  T`You can build a new value from the old one. \`score += 10\` is short for \`score = score + 10\`. There is also \`-=\`, \`*=\` and \`/=\`.`,
  { q: 'What does this print?', code: T`coins = 10
coins += 5
coins = coins % 4
print(coins)`, o: ['3', '3.75', '15', '4'], a: 0, w: '10 + 5 is 15. Three 4s make 12, which leaves 3.' },
 ], task: { do: T`A film lasts 135 minutes. Work out \`hours\` (whole hours) and \`minutes\` (what is left over), then print both. Let Python do the sums: I will test with other film lengths.`,
  start: T`total = 135

`, sol: T`total = 135
hours = total // 60
minutes = total % 60
print(hours)
print(minutes)`,
  hints: ['This is the egg box example. The box size is 60.', 'hours uses //, minutes uses %.'],
  checks: [['hours is 2', T`assert need("hours") == 2, "hours is %r." % g["hours"]`], ['minutes is 15', T`assert need("minutes") == 15, "minutes is %r." % g["minutes"]`], ['Prints both', T`assert nums(out) == [2, 15], "Print hours, then minutes."`], ['Still right for a 200 minute film', T`r = rerun(total=200); assert (r.g["hours"], r.g["minutes"]) == (3, 20), "With total = 200 I expected 3 and 20, got %s and %s." % (r.g["hours"], r.g["minutes"])`]] } },

{ id: 'v4', name: 'Types and converting', steps: [
  T`Every value has a **type**. Whole numbers are \`int\`, decimals are \`float\`, text is \`str\` (string), and \`True\`/\`False\` are \`bool\`. Ask with \`type()\`.`,
  { c: T`print(type(5))
print(type(5.0))
print(type("5"))` },
  T`The type decides what happens. \`+\` adds numbers but **glues** text.`,
  { c: T`print(5 + 5)
print("5" + "5")` },
  T`Convert with \`int()\`, \`float()\` and \`str()\`. Anything typed by a person or read from a file arrives as text, so you will do this constantly.`,
  { c: T`price = float("2.50")
print(price * 2)
print(round(3.14159, 2))` },
  { q: 'What does this print?', code: T`a = "3"
print(a * 2)`, o: ['6', '33', 'An error', '3 2'], a: 1, w: 'a is text, and text * 2 repeats it. No error, just a wrong answer, which makes this bug sneaky.' },
 ], task: { do: T`A web form gave you two pieces of text. Create \`total\`, the price times the quantity, as a real number. Then print it rounded to 2 decimal places.`,
  start: T`price_text = "19.99"
qty_text = "3"

`, sol: T`price_text = "19.99"
qty_text = "3"
total = float(price_text) * int(qty_text)
print(round(total, 2))`,
  hints: ['19.99 has a decimal point, so it needs float(). The quantity is whole, so int().', 'Convert first, then multiply: float(price_text) * ...'],
  checks: [['total is a number', T`need("total", (int, float))`], ['total is 59.97', T`assert near(need("total"), 59.97), "total is %r." % g["total"]`], ['Prints 59.97', T`assert lines == ["59.97"], "Printed: %s" % lines`], ['Works for 4 at 2.25', T`r = rerun(price_text="2.25", qty_text="4"); assert near(r.g["total"], 9), "Got %r, expected 9." % r.g["total"]`]] } },

{ id: 'v5', name: 'Assign multiple values', steps: [
  T`You can fill several variables on one line. Left matches right, in order.`,
  { c: T`x, y, z = "Orange", "Banana", "Cherry"
print(x)
print(z)` },
  T`One value can go to several names: \`a = b = 0\`. A list can be unpacked too, as long as the counts match.`,
  { c: T`a = b = 0
first, second = ["gold", "silver"]
print(a, b, first, second)` },
  T`Python works out the **whole right side first**, then stores. That detail is about to matter.`,
  { q: 'What does this print?', code: T`a = 1
b = 2
a = b
b = a
print(a, b)`, o: ['2 1', '2 2', '1 2', '1 1'], a: 1, w: 'After a = b, the 1 is gone for good. b = a then copies 2 back. So this is not a swap.' },
 ], task: { do: T`Swap the contents of \`left\` and \`right\`, then print \`left\` and then \`right\`. Do not type the words red or blue again: I will test with different contents.`,
  start: T`left = "red"
right = "blue"

`, sol: T`left = "red"
right = "blue"
left, right = right, left
print(left)
print(right)`,
  hints: ['Two separate lines lose one of the values. Do it in one line.', 'The right side is worked out first, so left, right = ... can use both old values.'],
  checks: [['left is now "blue"', T`assert need("left") == "blue"`], ['right is now "red"', T`assert need("right") == "red"`], ['Prints both', T`assert lines == ["blue", "red"], "Printed: %s" % lines`], ['Swaps any two values', T`r = rerun(left="cat", right="dog"); assert (r.g["left"], r.g["right"]) == ("dog", "cat"), "With cat and dog it did not swap."`]] } },

{ id: 'v6', name: 'Output variables', steps: [
  T`\`print\` takes several things, separated by commas, and puts a space between them. For real control use an **f-string**: an \`f\` before the quotes, and variables in curly brackets.`,
  { c: T`name = "Zara"
level = 7
print("Player", name, "level", level)
print(f"{name} reached level {level}!")` },
  T`The brackets can hold sums. Add \`:.2f\` to show exactly 2 decimal places, which is how you print money.`,
  { c: T`price = 4.5
print(f"Two cost {price * 2}")
print(f"Two cost {price * 2:.2f}")` },
  { q: 'What does this print?', code: T`pets = 3
print("I have {pets} pets")`, o: ['I have 3 pets', 'I have {pets} pets', 'An error', 'I have pets pets'], a: 1, w: 'There is no f before the quotes, so the brackets are just characters.' },
 ], task: { do: T`Print one receipt line that looks exactly like this:
\`3 x Coffee = 8.85\`
Build it from the three variables with an f-string, with 2 decimal places on the total.`,
  start: T`item = "Coffee"
price = 2.95
qty = 3

`, sol: T`item = "Coffee"
price = 2.95
qty = 3
print(f"{qty} x {item} = {price * qty:.2f}")`,
  hints: ['Start with f"{qty} x ..." and fill in the rest.', 'The last bracket holds a sum and a format: {price * qty:.2f}'],
  checks: [['Prints 3 x Coffee = 8.85', T`assert lines == ["3 x Coffee = 8.85"], "You printed: %s" % (lines or "nothing")`], ['Works for 2 teas at 1.50', T`r = rerun(item="Tea", price=1.5, qty=2); assert r.lines == ["2 x Tea = 3.00"], "Expected 2 x Tea = 3.00, got %s" % r.lines`]] } },
], boss: { id: 'b1', name: 'The Till Troll', sprite: 'troll', line: 'Every number on my till is text. Nobody has ever got the right change.',
  brief: T`The shop's till is broken. Everything it knows is in the variables at the top. Print these four lines, exactly in this format:
\`Headphones x3\`
\`Total: 66.15\`
\`Change: 33.85\`
\`Tens: 3, left over: 3.85\`
The **total** is price times quantity, with the discount percentage taken off. The **change** is what comes back from \`paid\`. The last line splits the change into as many whole 10 notes as possible, plus the rest. The troll will swap the numbers at the top, so nothing may be hard-coded.`,
  start: T`item = "Headphones"
price_text = "24.50"
qty_text = "3"
discount_percent = 10
paid = 100

`, sol: T`item = "Headphones"
price_text = "24.50"
qty_text = "3"
discount_percent = 10
paid = 100

full = float(price_text) * int(qty_text)
total = full - full * discount_percent / 100
change = paid - total
tens = int(change // 10)
rest = change % 10
print(f"{item} x{qty_text}")
print(f"Total: {total:.2f}")
print(f"Change: {change:.2f}")
print(f"Tens: {tens}, left over: {rest:.2f}")`,
  hints: ['Work in small named steps: the full price, then the discount, then the change. Print each one while you build. (Lesson: Types and converting)', '10 percent of a price is price * 10 / 100. The notes are the egg boxes again, with a box of 10. (Lesson: Numbers and maths)', '33.85 // 10 gives 3.0, not 3. Wrap it in int() before you print it.'],
  checks: [['Line 1: item and quantity', T`assert len(lines) > 0 and lines[0] == "Headphones x3", "Line 1 is %s" % (lines[:1] or "missing")`], ['Line 2: discounted total', T`assert len(lines) > 1 and lines[1] == "Total: 66.15", "Line 2 is %s" % (lines[1:2] or "missing")`], ['Line 3: change', T`assert len(lines) > 2 and lines[2] == "Change: 33.85", "Line 3 is %s" % (lines[2:3] or "missing")`], ['Line 4: notes and the rest', T`assert len(lines) > 3 and lines[3] == "Tens: 3, left over: 3.85", "Line 4 is %s" % (lines[3:4] or "missing")`], ['Survives new numbers', T`r = rerun(item="Lamp", price_text="12.00", qty_text="2", discount_percent=25, paid=50); w = ["Lamp x2", "Total: 18.00", "Change: 32.00", "Tens: 3, left over: 2.00"]; assert r.lines == w, "2 lamps at 12.00, 25 percent off, 50 paid. Expected %s, got %s" % (w, r.lines)`]] } });

WORLDS.push({ id: 'decisions', day: 1, name: 'Decisions', blurb: 'Ask questions and take different paths.', items: [
{ id: 'd1', name: 'Asking the user', steps: [
  T`\`input()\` stops the program and waits for someone to type in the terminal. Whatever they type comes back as text.`,
  { c: T`name = input("Your name? ")
print(f"Hi {name}")` },
  T`Always text, even if it looks like a number. To do maths with it, wrap it: \`int(input(...))\`.`,
  { c: T`n = int(input("Pick a number: "))
print(n * 10)` },
  { q: 'The user types 4. What does this print?', code: T`n = input("Number? ")
print(n + n)`, o: ['8', '44', 'An error', 'n + n'], a: 1, w: 'n is the text "4", and text + text glues together.' },
 ], task: { do: T`Ask for a person's age. Then print \`Next year you will be 31\`, with the right number for the age they typed.`, inputs: ['30'],
  start: T``, sol: T`age = int(input("Age? "))
print(f"Next year you will be {age + 1}")`,
  hints: ['Convert the answer to a whole number before you add 1.', 'age = int(input("Age? ")) then an f-string with {age + 1}'],
  checks: [['Typing 30 gives 31', T`assert lines == ["Next year you will be 31"], "I typed 30 and your program printed: %s" % lines`], ['Typing 9 gives 10', T`r = rerun(inputs=["9"]); assert r.lines == ["Next year you will be 10"], "I typed 9 and got: %s" % r.lines`]] } },

{ id: 'd2', name: 'True or false', steps: [
  T`A comparison is a question with the answer \`True\` or \`False\`. You have \`>\`, \`<\`, \`>=\`, \`<=\`, \`==\` (is equal to) and \`!=\` (is not equal to).`,
  { c: T`print(5 > 3)
print(5 == 6)
print("cat" != "dog")` },
  T`One \`=\` stores. Two \`==\` ask. Mixing them up is the most common beginner bug there is.`,
  T`You can store the answer like any other value.`,
  { c: T`temp = 31
is_hot = temp > 30
print(is_hot)` },
  { q: 'What does this print?', code: T`limit = 18
age = 18
print(age > limit)`, o: ['True', 'False', '18', 'An error'], a: 1, w: '18 is not greater than 18. If 18 should count, you want >=. Always test the edge value.' },
 ], task: { do: T`Riders must be at least 120 cm tall. Create \`can_ride\`, which is True if \`height\` is tall enough. Create \`is_even\`, which is True if \`ticket\` is an even number. Print both.`,
  start: T`height = 120
ticket = 57

`, sol: T`height = 120
ticket = 57
can_ride = height >= 120
is_even = ticket % 2 == 0
print(can_ride)
print(is_even)`,
  hints: ['"At least 120" includes 120.', 'An even number leaves no remainder when you divide by 2. Remember %?', 'is_even = ticket % 2 == 0'],
  checks: [['can_ride is True at exactly 120', T`assert need("can_ride", bool) is True, "Exactly 120 is tall enough."`], ['is_even is False for 57', T`assert need("is_even", bool) is False`], ['Prints both', T`assert lines == ["True", "False"], "Printed: %s" % lines`], ['Right for 119 cm, ticket 8', T`r = rerun(height=119, ticket=8); assert (r.g["can_ride"], r.g["is_even"]) == (False, True), "Expected False and True, got %s and %s." % (r.g["can_ride"], r.g["is_even"])`]] } },

{ id: 'd3', name: 'if and else', steps: [
  T`\`if\` runs some lines only when a condition is True. Two things make it work: the **colon** at the end, and the **4 spaces** in front of the lines that belong to it.`,
  { c: T`score = 80
if score >= 50:
    print("You passed")
    print("Well played")
print("Game over")` },
  T`"Game over" is not indented, so it prints either way. Change 80 to 20 in your head: only the last line would run. \`else\` catches everything that did not match.`,
  { c: T`lives = 0
if lives > 0:
    print("Keep going")
else:
    print("You lost")` },
  { q: 'What does this print?', code: T`x = 5
if x > 10:
    print("A")
print("B")`, o: ['A', 'B', 'A then B', 'Nothing'], a: 1, w: 'The condition is False, so A is skipped. B is not indented, so it always runs.' },
 ], task: { do: T`If \`battery\` is below 20, print \`Charge now\`. Otherwise print \`All good\`.`,
  start: T`battery = 15

`, sol: T`battery = 15
if battery < 20:
    print("Charge now")
else:
    print("All good")`,
  hints: ['Shape: if ...: then an indented print, then else: with its own indented print.', '"Below 20" does not include 20.'],
  checks: [['15 says Charge now', T`assert lines == ["Charge now"], "Printed: %s" % lines`], ['80 says All good', T`r = rerun(battery=80); assert r.lines == ["All good"], "With 80 it printed %s" % r.lines`], ['Exactly 20 says All good', T`r = rerun(battery=20); assert r.lines == ["All good"], "With 20 it printed %s. 20 is not below 20." % r.lines`]] } },

{ id: 'd4', name: 'Many paths with elif', steps: [
  T`\`elif\` means "otherwise, if". Python checks from the top and takes the **first** match. Then it skips the rest.`,
  { c: T`score = 72
if score >= 80:
    print("Gold")
elif score >= 60:
    print("Silver")
elif score >= 40:
    print("Bronze")
else:
    print("Try again")` },
  T`72 is also at least 40, but Silver matched first. So the order matters: put the strictest test at the top.`,
  { q: 'What does this print?', code: T`n = 95
if n >= 40:
    print("Bronze")
elif n >= 80:
    print("Gold")`, o: ['Gold', 'Bronze', 'Bronze then Gold', 'Nothing'], a: 1, w: '95 passes the first test, so Gold is never even checked. Wrong order, no error message.' },
 ], task: { do: T`Print one word for the temperature: \`Freezing\` for 0 or below, \`Cold\` for anything up to 15, \`Warm\` for anything up to 25, and \`Hot\` above that. 15 is Cold and 25 is Warm.`,
  start: T`temp = 12

`, sol: T`temp = 12
if temp <= 0:
    print("Freezing")
elif temp <= 15:
    print("Cold")
elif temp <= 25:
    print("Warm")
else:
    print("Hot")`,
  hints: ['Start from the coldest and work up with <=.', 'By the time Python reaches the second test, it already knows temp is above 0. You do not need to check that again.'],
  checks: [['12 is Cold', T`assert lines == ["Cold"], "Printed: %s" % lines`], ['0 is Freezing', T`r = rerun(temp=0); assert r.lines == ["Freezing"], "0 gave %s" % r.lines`], ['15 and 25 land on the right side', T`a, b = rerun(temp=15).lines, rerun(temp=25).lines; assert (a, b) == (["Cold"], ["Warm"]), "15 gave %s and 25 gave %s" % (a, b)`], ['30 is Hot', T`r = rerun(temp=30); assert r.lines == ["Hot"], "30 gave %s" % r.lines`]] } },

{ id: 'd5', name: 'and, or, not', steps: [
  T`Join conditions together. \`and\` needs both to be True. \`or\` needs at least one. \`not\` flips the answer.`,
  { c: T`age = 25
has_ticket = False
print(age >= 18 and has_ticket)
print(age >= 18 or has_ticket)
print(not has_ticket)` },
  T`Each side must be a full question. \`if day == "Sat" or "Sun":\` looks right but is **always** True, because a bit of non-empty text counts as True on its own.`,
  { c: T`day = "Mon"
if day == "Sat" or day == "Sun":
    print("Weekend")
else:
    print("Work day")` },
  T`When you mix \`and\` with \`or\`, use brackets to say what you mean.`,
  { q: 'What does this print?', code: T`rich = False
famous = True
print((rich or famous) and not rich)`, o: ['True', 'False', 'An error', 'famous'], a: 0, w: 'rich or famous is True. not rich is True. True and True is True.' },
 ], task: { do: T`A shop delivers for free when the order is 50 or more, **or** when the customer is a member. But it never delivers for free abroad. Store the answer in \`free\`, then print \`Free delivery\` or \`Pay delivery\`.`,
  start: T`total = 30
is_member = True
is_abroad = False

`, sol: T`total = 30
is_member = True
is_abroad = False
free = (total >= 50 or is_member) and not is_abroad
if free:
    print("Free delivery")
else:
    print("Pay delivery")`,
  hints: ['Build it in two parts: the "or" part in brackets, then "and not abroad".', 'if free: works by itself, because free is already True or False.'],
  checks: [['Member spending 30: free', T`assert need("free", bool) is True and lines == ["Free delivery"], "free is %r and it printed %s" % (g["free"], lines)`], ['Non-member spending 30: pays', T`r = rerun(is_member=False); assert r.lines == ["Pay delivery"], "Got %s" % r.lines`], ['Non-member spending 50: free', T`r = rerun(is_member=False, total=50); assert r.lines == ["Free delivery"], "Got %s" % r.lines`], ['Big order abroad: pays', T`r = rerun(total=200, is_abroad=True); assert r.lines == ["Pay delivery"], "Got %s. Brackets?" % r.lines`]] } },
], boss: { id: 'b2', name: 'The Gatekeeper', sprite: 'gate', line: 'Kids, pensioners, Tuesdays, members. My rules have never once been applied correctly.',
  brief: T`Run the cinema door. Ask three questions, in this order: the **age**, the **day** (such as Tuesday), and whether they are a **member** (yes or no). Then print the price like this: \`Ticket: 6.00\`
A standard ticket is 12. Ages 5 to 15, and 65 or over, pay 6. Under 5 is free.
On Tuesday, take 2 off. After that, members pay half. Free tickets stay free: nobody gets money back.
If the age is negative, print only \`Invalid age\`.`,
  inputs: ['30', 'Friday', 'no'],
  start: T``, sol: T`age = int(input("Age? "))
day = input("Day? ")
member = input("Member? ")

if age < 0:
    print("Invalid age")
else:
    if age < 5:
        price = 0
    elif age <= 15 or age >= 65:
        price = 6
    else:
        price = 12
    if day == "Tuesday" and price > 0:
        price -= 2
    if member == "yes":
        price = price / 2
    print(f"Ticket: {price:.2f}")`,
  hints: ['Do it in stages: find the base price with if/elif/else, then adjust that same variable. (Lesson: Many paths with elif)', 'The discounts are separate ifs, not elifs, because both can apply to the same person.', 'A toddler on a Tuesday would pay -2. What extra condition stops that? (Lesson: and, or, not)'],
  checks: [['Adult on a Friday: 12.00', T`assert lines == ["Ticket: 12.00"], "30, Friday, no. Printed %s" % lines`], ['Child 6.00, and the edges 5, 15, 16, 65', T`
for a, w in (("10", "6.00"), ("5", "6.00"), ("15", "6.00"), ("16", "12.00"), ("65", "6.00")):
    r = rerun(inputs=[a, "Friday", "no"]); assert r.lines == ["Ticket: " + w], "Age %s on Friday should be %s, got %s" % (a, w, r.lines)`], ['Tuesday first, then the member half', T`
for i, w in ((["30", "Tuesday", "no"], "10.00"), (["30", "Tuesday", "yes"], "5.00"), (["70", "Monday", "yes"], "3.00")):
    r = rerun(inputs=i); assert r.lines == ["Ticket: " + w], "%s should be %s, got %s" % (i, w, r.lines)`], ['A toddler on Tuesday is still free', T`r = rerun(inputs=["3", "Tuesday", "yes"]); assert r.lines == ["Ticket: 0.00"], "Got %s" % r.lines`], ['Negative age is refused', T`
r = rerun(inputs=["-4", "Friday", "no"]); assert r.lines == ["Invalid age"], "Age -4 printed %s" % r.lines`]] } });

WORLDS.push({ id: 'loops', day: 1, name: 'Loops', blurb: 'Make the computer do the boring part.', items: [
{ id: 'l1', name: 'for and range', steps: [
  T`A \`for\` loop repeats its indented lines. \`range(5)\` counts 0, 1, 2, 3, 4. It starts at 0 and stops **before** 5.`,
  { c: T`for i in range(5):
    print(i)` },
  T`\`range(start, stop)\` picks the start, and \`range(start, stop, step)\` sets the jump. The stop is never included.`,
  { c: T`for n in range(2, 11, 4):
    print(f"n is now {n}")
print("Done")` },
  { q: 'What is the last number printed?', code: T`for i in range(1, 6):
    print(i)`, o: ['4', '5', '6', '1'], a: 1, w: 'The stop value, 6, is not included. To count up to N, write range(1, N + 1).' },
 ], task: { do: T`Print the times table for \`number\`, from 1 to 10. The first line should look like \`7 x 1 = 7\` and the last like \`7 x 10 = 70\`.`,
  start: T`number = 7

`, sol: T`number = 7
for i in range(1, 11):
    print(f"{number} x {i} = {number * i}")`,
  hints: ['You want 1 to 10, so the stop has to be 11.', 'Inside the loop, one f-string: number, i, and number * i.'],
  checks: [['Prints 10 lines', T`assert len(lines) == 10, "You printed %d lines." % len(lines)`], ['First and last lines are right', T`assert lines[0] == "7 x 1 = 7" and lines[-1] == "7 x 10 = 70", "First: %s. Last: %s." % (lines[0], lines[-1])`], ['Uses a loop', T`assert uses("For", "While"), "Use a loop, not ten prints."`], ['Works for the 12 times table', T`r = rerun(number=12); assert r.lines == ["12 x %d = %d" % (i, 12 * i) for i in range(1, 11)], "With 12, the first lines were %s" % r.lines[:2]`]] } },

{ id: 'l2', name: 'Keeping a running total', steps: [
  T`The most useful loop pattern: start a variable at 0 **before** the loop, add to it **inside**, use it **after**.`,
  { c: T`total = 0
for n in range(1, 5):
    total += n
    print(f"added {n}, total is {total}")
print(total)` },
  T`After you run that, press **Step through** under the editor. You can watch \`n\` and \`total\` change line by line.`,
  T`Put an \`if\` inside the loop to be picky. The \`if\` is indented once, and its own lines twice.`,
  { c: T`evens = 0
for n in range(10):
    if n % 2 == 0:
        evens += 1
print(evens)` },
  { q: 'What does this print?', code: T`for n in range(1, 4):
    total = 0
    total += n
print(total)`, o: ['6', '3', '0', '1'], a: 1, w: 'total goes back to 0 on every lap, so only the last n survives. The starting line belongs above the loop.' },
 ], task: { do: T`Add up every number from 1 to \`limit\` (including \`limit\`) that divides exactly by 3. Store it in \`total\` and print it once, at the end.`,
  start: T`limit = 20

`, sol: T`limit = 20
total = 0
for n in range(1, limit + 1):
    if n % 3 == 0:
        total += n
print(total)`,
  hints: ['3 + 6 + 9 + 12 + 15 + 18. Which test picks those numbers out?', 'To include limit, the range has to stop at limit + 1.'],
  checks: [['total is 63', T`assert need("total") == 63, "total is %r." % g["total"]`], ['Printed once, at the end', T`assert lines == ["63"], "Printed: %s. Check the indentation of print." % lines[:5]`], ['Includes the limit itself (limit = 9)', T`r = rerun(limit=9); assert r.g["total"] == 18, "3 + 6 + 9 is 18, got %r." % r.g["total"]`]] } },

{ id: 'l3', name: 'while loops', steps: [
  T`Use \`for\` when you know how many laps you need. Use \`while\` when you only know when to stop. It keeps going as long as its condition is True.`,
  { c: T`fuel = 10
while fuel > 0:
    print(f"fuel: {fuel}")
    fuel -= 4
print("Empty")` },
  T`Something inside must move you towards the end. Forget \`fuel -= 4\` and it runs forever. If that happens here, it gets cut off after a few seconds, or press **Stop**.`,
  { q: 'What does this print?', code: T`n = 1
while n < 20:
    n = n * 3
print(n)`, o: ['9', '18', '27', '20'], a: 2, w: 'n goes 1, 3, 9, 27. At 9 the condition still holds, so it multiplies once more before stopping.' },
 ], task: { do: T`You have 100 in savings and it grows by 10 percent every year. How many full years until it reaches \`goal\` or more? Store that in \`years\` and print it.`,
  start: T`savings = 100
goal = 200

`, sol: T`savings = 100
goal = 200
years = 0
while savings < goal:
    savings = savings * 1.1
    years += 1
print(years)`,
  hints: ['Keep looping while savings is still below the goal.', 'Two things change on each lap: savings grows, and years goes up by 1.', 'Growing by 10 percent is the same as multiplying by 1.1.'],
  checks: [['It takes 8 years to reach 200', T`assert need("years") == 8, "years is %r." % g["years"]`], ['Prints the answer once', T`assert nums(out) == [8], "Printed: %s" % lines[:5]`], ['Takes 0 years if you are already there', T`r = rerun(savings=300); assert r.g["years"] == 0, "Starting with 300, got %r." % r.g["years"]`], ['Works for a goal of 1000', T`r = rerun(goal=1000); assert r.g["years"] == 25, "Expected 25, got %r." % r.g["years"]`]] } },

{ id: 'l4', name: 'break and continue', steps: [
  T`\`break\` leaves the loop at once. \`continue\` skips the rest of this lap and starts the next one.`,
  { c: T`for n in range(1, 8):
    if n == 3:
        continue
    if n == 6:
        break
    print(n)` },
  T`\`while True:\` with a \`break\` is a common way to say "repeat until something happens". Asking again until the answer makes sense is the classic use.`,
  { c: T`while True:
    word = input("Say the magic word: ")
    if word == "please":
        break
    print("Nope")
print("Thank you")` },
  { q: 'What does this print?', code: T`count = 0
for n in range(5):
    if n == 2:
        break
    count += 1
print(count)`, o: ['5', '4', '2', '3'], a: 2, w: 'Laps n = 0 and n = 1 each add 1. At n = 2 it leaves before adding.' },
 ], task: { do: T`Find the first number **above** \`start\` that divides exactly by both 7 and 9. Store it in \`found\`, print it, and stop looking.`,
  start: T`start = 100

`, sol: T`start = 100
n = start + 1
while True:
    if n % 7 == 0 and n % 9 == 0:
        found = n
        break
    n += 1
print(found)`,
  hints: ['Begin at start + 1 and go up by 1 each lap, with while True.', 'When both remainders are 0, save the number and break.'],
  checks: [['Finds 126', T`assert need("found") == 126, "found is %r." % g["found"]`], ['Prints only that', T`assert lines == ["126"], "Printed: %s" % lines[:5]`], ['Works from another start', T`a, b = rerun(start=126).g["found"], rerun(start=1000).g["found"]; assert (a, b) == (189, 1008), "From 126 expected 189, got %r. From 1000 expected 1008, got %r." % (a, b)`]] } },

{ id: 'l5', name: 'Looping over text', steps: [
  T`A \`for\` loop can walk through anything that holds several items. Text is a row of characters, so you get one letter per lap.`,
  { c: T`for letter in "code":
    print(letter)
print(len("code"))` },
  T`\`in\` also asks a question: is this inside that?`,
  { c: T`print("a" in "banana")
print("x" in "banana")` },
  T`You can build text up the same way you build a total. Start with an empty string and add to it.`,
  { c: T`result = ""
for letter in "abc":
    result = result + letter + "-"
print(result)` },
  { q: 'What does this print?', code: T`out = ""
for ch in "cat":
    out = ch + out
print(out)`, o: ['cat', 'tac', 't', 'c a t'], a: 1, w: 'Each new letter goes in front of what is there: c, ac, tac. That reverses the word.' },
 ], task: { do: T`Hide a password. Build \`hidden\` from \`word\` by replacing every vowel (a, e, i, o, u) with \`*\` and keeping the other letters. Count the vowels in \`vowels\`. Print \`hidden\`, then \`vowels\`.`,
  start: T`word = "education"

`, sol: T`word = "education"
hidden = ""
vowels = 0
for ch in word:
    if ch in "aeiou":
        hidden += "*"
        vowels += 1
    else:
        hidden += ch
print(hidden)
print(vowels)`,
  hints: ['Two starting values before the loop: an empty string and a 0.', 'ch in "aeiou" tells you whether a letter is a vowel.', 'A vowel adds "*" to hidden. Anything else adds the letter itself.'],
  checks: [['hidden is *d*c*t**n', T`assert need("hidden", str) == "*d*c*t**n", "hidden is %r." % g["hidden"]`], ['vowels is 5', T`assert need("vowels") == 5, "vowels is %r." % g["vowels"]`], ['Prints both', T`assert lines == ["*d*c*t**n", "5"], "Printed: %s" % lines[:5]`], ['Works for "rhythm" and "banana"', T`a, b = rerun(word="rhythm"), rerun(word="banana"); assert (a.g["hidden"], a.g["vowels"], b.g["hidden"], b.g["vowels"]) == ("rhythm", 0, "b*n*n*", 3), "rhythm gave %r, banana gave %r." % (a.g["hidden"], b.g["hidden"])`]] } },
], boss: { id: 'b3', name: 'The Loan Hydra', sprite: 'hydra', line: 'Pay off one month and another grows back. Tell me when it ends. If it ends.',
  brief: T`Simulate paying off a loan. Each month, first the interest is added (\`rate\` percent of what is still owed), then \`payment\` is paid. In the last month you only pay what is left, so the balance never drops below 0. Print one line per month, then two summary lines:
\`Month 1: 870.00\`
\`Month 2: 737.40\`
...
\`Cleared in 8 months\`
\`Interest paid: 84.21\`
Beware: if the payment does not cover the first month's interest, the debt never shrinks. Then print only \`Never clears\`.`,
  start: T`balance = 1000
rate = 2
payment = 150

`, sol: T`balance = 1000
rate = 2
payment = 150

month = 0
interest_paid = 0
if payment <= balance * rate / 100:
    print("Never clears")
else:
    while balance > 0:
        interest = balance * rate / 100
        interest_paid += interest
        balance += interest
        if balance < payment:
            balance = 0
        else:
            balance -= payment
        month += 1
        print(f"Month {month}: {balance:.2f}")
    print(f"Cleared in {month} months")
    print(f"Interest paid: {interest_paid:.2f}")`,
  hints: ['You do not know the number of months in advance. Which loop does that point to? (Lesson: while loops)', 'You need two running values from before the loop: a month counter and the interest so far. (Lesson: Keeping a running total)', 'Test "never clears" before the loop starts, and put the whole loop in the else.'],
  checks: [['Month 1 is 870.00', T`assert lines and lines[0] == "Month 1: 870.00", "First line: %s" % (lines[:1] or "nothing")`], ['Every month is right, ending on 0.00', T`
b, w, m = 1000, [], 0
while b > 0:
    b *= 1.02; b = 0 if b < 150 else b - 150; m += 1; w.append("Month %d: %.2f" % (m, b))
got = [l for l in lines if l.startswith("Month")]
for i, x in enumerate(w): assert i < len(got) and got[i] == x, "Expected %s, got %s" % (x, got[i] if i < len(got) else "nothing")
assert len(got) == len(w), "Too many months."`], ['The summary lines are right', T`assert lines[-2:] == ["Cleared in 8 months", "Interest paid: 84.21"], "Last lines: %s" % lines[-2:]`], ['Survives another loan', T`r = rerun(balance=500, rate=10, payment=200); w = ["Month 1: 350.00", "Month 2: 185.00", "Month 3: 3.50", "Month 4: 0.00", "Cleared in 4 months", "Interest paid: 103.85"]; assert r.lines == w, "500 at 10 percent paying 200. Expected %s, got %s" % (w, r.lines)`], ['Spots a loan that never clears', T`
for p in (20, 5):
    r = rerun(payment=p); assert r.lines == ["Never clears"], "Paying %d a month should print only Never clears. Got %s" % (p, r.lines[:3])`]] } });
