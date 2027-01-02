import { categories, levels, type Passage } from "./model";
function page(
  id: string,
  title: string,
  category: number,
  difficulty: number,
  content: string,
): Passage {
  return {
    id,
    title,
    category: categories[category],
    difficulty: levels[difficulty],
    content,
  };
}
export const passages = [
  page(
    "last-ferry",
    "The Last Ferry",
    1,
    1,
    `The last ferry left the village at six. On most evenings, Mira could tell the time by the low note of its horn and the sudden flight of the birds along the shore.
That Thursday, the lake was still. A thin strip of sunlight lay across the water, reaching from the old pier to the steps of her grandfather's shop. She put down her pencil and went outside.
On the far bank, someone was flashing a mirror. Three quick flashes, a pause, then three more. Mira ran to the shed and pulled the blue canoe from beneath a pile of fishing nets.
Her grandfather appeared in the doorway with two life jackets and a paper bag. "Take the bread," he called. "If it's your brother, he'll be hungry."
Halfway across, she saw the ferry tucked into a small bay. Its passengers were standing on the upper deck, looking down at something in the shallows. The captain waved her closer.
A young deer had caught its antlers in a coil of rope. Each time the ferry moved, the animal pulled away. Mira slipped the paddle into the canoe and let the current carry her the last few yards.
The captain passed her a knife on the end of a pole. It took just one cut. The deer leaped onto the bank and disappeared into the reeds before anyone could take a photograph.
A familiar face leaned over the rail. Her brother held up a little round mirror and grinned. "Did you bring anything to eat?"
By the time the ferry reached the village, the windows along the shore were bright. Her grandfather was waiting on the pier with his watch in his hand.
"Seven minutes late," he said, looking at the empty bag. "And you didn't leave me a single slice."`,
  ),
  page(
    "0-market",
    "Before the Market Opens",
    0,
    0,
    `My mother and I get up at five on Saturdays. We pack twelve small boxes of bread into the back of our car. By the time we reach the market, the sky is pale blue. There are no shops open yet. A man in a green coat is sweeping the square.
We always have the same spot under the clock. I put the table together while Mum counts the bags. The red cloth goes on first. Then we set out the bread in rows. I leave a little room at the end for the book where we write down special orders.
Our first visitor is usually the woman who runs the flower stall. She brings us a cup of hot tea each and takes a brown loaf for her lunch. We talk about the week and watch the other stalls go up. Sometimes she gives me a few flowers that have lost their long stems.
At eight the clock rings and the buses arrive. For the next three hours I hardly have time to look up. I know many of our customers by name. One little boy likes to pick a loaf that looks like a face. He holds it up so his father can see the smile.
We drive home with empty boxes and a bag of fruit. On the kitchen table I put a glass of water and the short flowers. They last until Thursday, when we start to think about the next market and how much flour we will need.`,
  ),
  page(
    "0-room",
    "A Room for Guests",
    0,
    0,
    `There is a small room at the top of our house. It has one window and a door that makes a loud noise when you open it. For years we kept old toys and winter clothes in there. Last month we decided to make it into a room for guests.
The first job was to find new homes for all the things in the room. My sister took the wooden train for her son. We gave the warm coats to a shop near the park. Behind a tall box I found a picture of our old dog. I put it on the wall by the door.
We washed the floor and painted the walls white. Dad fixed the door with a little oil. I borrowed a blue chair from the kitchen and made a shelf for books. Our friends across the road gave us a bed they no longer used.
On Friday my aunt came to stay. I showed her where to hang her coat and how to open the window. She sat down in the blue chair and looked out over the roofs. From there you could see the river and a small white boat tied to a tree.
In the morning I went up with a cup of tea. My aunt was still in the chair with a book in her lap. She had been up since six to see the sun rise. Now I often go up there myself when the house is quiet and I have an hour to read.`,
  ),
  page(
    "0-directions",
    "How to Find the Hall",
    0,
    1,
    `If you are coming to the concert by train, allow about twenty minutes for the walk from the station. The hall is close enough to see from the platform, but the path along the canal is closed for repairs. You will need to cross the water by the road bridge instead.
Leave by the main entrance and turn right at the newspaper stand. Follow the row of shops until you reach a small garden with a stone seat in the middle. This is a good place to wait if you plan to meet anyone arriving on a later train.
Beyond the garden, a short flight of steps leads up to the bridge. There is also a level route around the back of the hotel. Both paths come out beside a pair of blue gates. Cross the bridge and look for a red brick building with round windows on your left.
Although the front doors will be open, anyone collecting tickets should go around to the side entrance. The desk is just inside, opposite a large painting of the canal in winter. Please have the name you used to book your seats ready when you reach the desk.
After the concert, volunteers will walk back to the station with anyone who would like company. Look for the yellow scarves near the coat room. The first group will leave ten minutes after the final song, and a second group will wait until the musicians have had a chance to come out and meet the audience.`,
  ),
  page(
    "0-recipes",
    "The Red Notebook",
    0,
    1,
    `When I moved into my first flat, my father gave me a red notebook with a shopping list tucked inside the cover. The first few pages contained instructions for making the meals we ate most often at home. He had left the rest of the book empty for me to fill.
The instructions were easy to follow until I reached the soup. After a careful list of ingredients and a drawing of the right size of pot, my father had written just one sentence. "Cook it until the kitchen smells like Sunday." I called him to ask how long that usually took.
He laughed and told me to look at the onions. Once they were soft enough to break apart under a spoon, I could add the beans. He stayed on the phone while I finished cooking, and we talked about the neighbours who had moved into the house next door.
In the years that followed, I added recipes from friends, relatives and a particularly helpful man at the vegetable market. I began to see why my father had found it hard to give a time for every step. Even the same variety of potato could behave quite differently from one week to the next.
My daughter recently asked for a copy of the book. We spent an afternoon taking pictures of the pages. When we reached the soup, she asked what a Sunday smelled like in our old house. I went to the cupboard to see if we had any beans.`,
  ),
  page(
    "0-minutes",
    "The Art of Taking Minutes",
    0,
    2,
    `At the first meeting of our neighbourhood association, I volunteered to keep the minutes. I owned a laptop, could type at a respectable speed and had never attended a meeting of the association before. Only the last of these qualifications explains my willingness to take on the job.
By the end of the evening I had produced eleven pages of remarkably faithful conversation. Somewhere among the objections to the proposed colour of the benches and a lengthy discussion about pigeons, we had apparently agreed to employ a gardener. Nobody reading my account could have said who was supposed to contact her.
Our previous secretary offered to help. Over coffee, she drew three columns on a piece of paper and labelled them "Decision", "Responsibility" and "Date". Whenever a discussion appeared to be winding down, she explained, she checked whether she could complete all three columns. If she couldn't, she interrupted.
I tried her method at the following meeting. To my surprise, the interruptions were welcomed, particularly by those who had interpreted a general expression of enthusiasm as a firm promise of financial support. We discovered several differences of opinion while there was still time to resolve them.
My minutes now occupy a single sheet, with an occasional attachment for estimates or architectural drawings. I do allow myself one small departure from the secretary's excellent system. At the bottom of each page I record the number of people who arrived by bicycle. After two years of quiet observation, I have enough evidence to propose a larger bicycle rack.`,
  ),
  page(
    "1-bell",
    "A Bell in the Snow",
    1,
    0,
    `A little bell rang outside the shop. Tom looked through the window and saw a line of small marks in the snow. They began at the bus stop and ended at his front door. He opened the door, but there was no one there.
The bell rang again. This time the sound came from under the steps. Tom got down on his knees and looked into the dark space. Two bright eyes looked back at him. A white cat was sitting on an old newspaper. It wore a red collar with a silver bell.
Tom went inside for a dish of water. When he came back, the cat had moved to the top step. It walked past him into the shop and jumped onto a chair by the fire. There it closed its eyes and went to sleep.
All morning Tom asked people if they knew the cat. Some said they had seen it at the school. Others thought it lived with the man who sold fruit by the station. At last a girl in a yellow hat came in with a basket.
"That is my basket," said Tom. He had left it on the bus that morning. The girl smiled and pointed to the cat. She had found them both on the back seat. When she picked up the basket, the cat had jumped out and run away.
Tom looked inside. Under his lunch was a piece of paper in his wife's hand. "Happy birthday," it said. "I hope you like your new friend."`,
  ),
  page(
    "1-tickets",
    "Two Seats in the Circle",
    1,
    1,
    `By the time the lights went down, the seat beside me was still empty. I folded my coat and placed it on the cushion. Every Thursday for six months I had bought two tickets to the smallest cinema in town, and every Thursday I had watched the film alone.
It was an arrangement I had made with my oldest friend, who worked on a ship. He could never tell me when he would be home, but he knew where to find me on a Thursday night. The woman at the ticket desk had stopped asking whether I expected company.
That evening the film was about a fishing village. Just as the hero was about to leave for the city, a voice behind me whispered, "He should take the morning boat." I turned around so quickly that my glasses fell into the space between the seats.
There was my friend, three rows back, holding a paper cup in each hand. He had arrived during the opening music and assumed the coat belonged to someone else. We spent the next few minutes looking for my glasses by the light of the screen.
When we finally sat down together, the hero had returned to the village with a wife and two small children. Neither of us could work out what had happened in between. On our way out we stopped at the desk to ask when the film would be shown again.
The woman smiled and reached for her book. "Shall I put you down for four seats next Thursday?"`,
  ),
  page(
    "1-ink",
    "The Mapmaker's Mistake",
    1,
    2,
    `On the morning the new maps arrived, a delegation from the western district appeared at my office to complain about a river. According to the oldest member of the delegation, the river had been running through his dining room since the beginning of the financial year.
I spread a copy across my desk. A delicate blue line, scarcely wider than a hair, wandered through the district before disappearing beneath the ornamental border. I recognised the line immediately. It was the route I had intended to take on a walking holiday the previous summer.
Ordinarily, an apology and a few strokes of a pen would have settled the matter. Unfortunately, the council had already appointed a harbour master, commissioned a study of seasonal flooding and invited tenders for the construction of two pedestrian bridges. The harbour master, a conscientious fellow, had written twice to enquire about the tides.
I accompanied the delegation home, carrying a measuring tape and a considerable sense of embarrassment. Beyond the last row of houses we encountered a dozen children floating paper boats in a narrow channel they had excavated across the common. Water from a leaking fountain supplied a modest but unmistakable current.
The oldest gentleman considered the channel, then examined my map. "If you were prepared to move the mouth a little to the south," he suggested, "I might be prepared to withdraw my objection."
We inaugurated the harbour on a particularly wet afternoon in September. The harbour master delivered a short address, and I was granted the privilege of launching the first commercial vessel, a folded invoice for cartographic services.`,
  ),
  page(
    "1-kite",
    "The Green Kite",
    1,
    0,
    `The wind took our kite over the wall on the first day of summer. My brother held on to the string until the last bit slipped through his fingers. We heard a soft sound on the other side. Then we heard a dog bark.
The wall was too high to climb. We walked all the way around the block to find the gate. A small sign said that the garden was open on Sundays. It was only Tuesday. My brother sat down on the path and put his head in his hands.
Just then a black nose came through a hole under the gate. A dog pushed a green piece of paper out to us. It was one corner of our kite. I took it and said thank you. The nose went away and came back with another piece.
We sat there for half an hour. The dog brought us the tail, the string and two thin sticks. It also brought us a yellow ball, a garden glove and a sock. We pushed the last three things back under the gate.
On Sunday we returned with a new kite and a bag of dog treats. An old woman was cutting roses by the gate. We told her about the clever dog and asked if we could play with it.
She led us to a little house under a tree. Inside were six black dogs with six black noses. My brother opened the bag and counted the treats. There were just enough for everyone.`,
  ),
  page(
    "2-mouse",
    "A Computer for the Club",
    2,
    0,
    `Our club has a new computer. It sits on a long desk near the window. Anyone who belongs to the club can use it for an hour at a time. There is a paper list on the wall where we write our names and the times we want to visit.
On Monday I showed my neighbour how to use the mouse. He wanted to draw a plan of his garden. We opened a simple drawing program and made a green box for the grass. Then we added a path and a round pond. He drew six little trees along the fence.
At first he found it hard to move the mouse in a straight line. Every time he tried to draw the garden wall, it came out with a bend in the middle. We found a tool that let him choose the two ends of a line. The computer did the rest.
We saved the drawing in a folder with his name on it. He made a second copy so that he could try a different plan without losing the first one. In this plan he moved the pond into a corner and put a bench under the trees.
On Tuesday he came back with a tape and a book full of numbers. He had measured the garden. We had made one small mistake in both of our plans. The garden was much longer than we thought, and there was room at the far end for a small house made of glass.`,
  ),
  page(
    "2-offline",
    "A Map Without a Signal",
    2,
    1,
    `The first time we tested our walking guide, we took it to a hill where almost every phone loses its signal. Our designer had packed sandwiches, a notebook and a printed copy of the map. By the time we reached the first gate, all three had proved useful.
The guide could show us a blue dot marking our position, but the landscape around it was blank. We had saved the names of the paths on the phone and forgotten the pictures that made up the map. At the office, a fast connection had hidden the problem completely.
Back at our desks we made a list of everything a walker might need between the station and the summit. The list included directions, small maps, photographs of difficult turns and a description of the return route. We put the entire collection into a single download and added a way to check that it was complete.
The next challenge was deciding what to do when a path changed. We gave each collection a date and kept the previous copy until its replacement was ready. That way, a train entering a tunnel in the middle of a download would leave the walker with a working guide.
A month later we climbed the hill again. This time the little blue dot moved across a detailed drawing of the valley. We still carried the paper map. Over lunch we spread it out on a rock and marked three places where the photographs needed to be taken again in better light.`,
  ),
  page(
    "2-sound",
    "The Sound of a Button",
    2,
    1,
    `A door closes with a click that tells you the catch has fallen into place. A button on a glass screen has no moving parts, so the person designing it must decide how to tell you that something has happened. A change in colour is one possibility. A short sound is another.
For our first experiment we recorded the sounds of objects around the office. A pen made a sharp snap, a small wooden drawer produced a gentle knock, and the lid of a metal box rang like a tiny bell. We cut each recording down to the moment of contact.
Everyone liked the bell when they heard it once. After a minute of entering numbers into a calculator, most people wanted to turn it off. The wooden knock was less exciting at first, but it remained comfortable to hear even after several hundred presses.
We also learned that timing mattered. A delay that seemed small on paper was enough to make some people press the same button twice. We arranged for the sound to be ready before the first touch and repeated the experiment with the same group of volunteers.
In the final version we offered three sounds, a volume control and a silent setting. We kept the change in colour as well. On a crowded bus, in a quiet library or at a desk shared with a sleeping cat, the best sound for a button might be no sound at all. The button still has to tell you that it worked.`,
  ),
  page(
    "2-clock",
    "The Two Clocks",
    2,
    2,
    `At midnight, a technician adjusted the clock on our laboratory computer by forty seconds. The correction was entirely justified, since the machine had been running fast for several weeks. Nevertheless, the following morning we discovered that a handful of experiments appeared to have finished before they began.
Our software had been asking a single clock to answer two rather different questions. Visitors wanted to know when an experiment had taken place, so that they could locate the corresponding entry in a notebook. Researchers wanted to know how much time had passed between the opening and closing of a shutter.
For the first purpose, a clock that follows local civil time is convenient. Its reading can be printed on a label, compared with a railway timetable or communicated over the telephone. Its susceptibility to correction, however, makes it a questionable instrument for measuring a brief exposure.
We introduced a separate counter that advanced steadily throughout each experiment. The counter's starting value was of little interest to anyone. What mattered was the difference between two readings, obtained under conditions in which a correction to the calendar could have no effect on the measurement.
The revised record contains both a date and an elapsed interval. It also contains an explanation of what happens if the instrument is suspended during an exposure, a circumstance that had previously been left to the imagination of the operator. We tested the change by moving the calendar back a full year. The resulting photograph was dated last spring, but its exposure lasted precisely as long as we expected.`,
  ),
  page(
    "2-archive",
    "The Unfinished Catalogue",
    2,
    2,
    `When the town library acquired a collection of architectural photographs, the most valuable document in the shipment appeared to be a handwritten index. It contained the names of buildings, the dates of alterations and occasional remarks about the people standing in doorways. Unfortunately, several photographers had used the same numbering system.
A search for photograph 214 produced a bakery, a railway bridge and an exceptionally clear portrait of a horse. Assigning fresh numbers would have resolved the ambiguity inside our catalogue, but it would also have broken the connection with decades of published references to the original collection.
We decided to give each photograph a permanent internal identifier while retaining every number written on its envelope. A separate record described the photographer, the source of the attribution and our confidence in it. Where the evidence was contradictory, both interpretations remained available for inspection.
Designing the search screen proved considerably harder than arranging the records. Readers generally arrived with the name of a street, an approximate year and a conviction that a particular building had once stood opposite a cinema. Few of them knew which photographer had been working in the district at the time.
We eventually organised the results around a map with an adjustable date range. Selecting a building revealed its earlier names and every photograph associated with the site. The horse, whose location had remained a mystery throughout the winter, was finally identified by a retired baker who recognised the peculiar arrangement of bricks behind its left ear. The catalogue gained another entry and a particularly enthusiastic volunteer.`,
  ),
  page(
    "3-ice",
    "Three Pieces of Ice",
    3,
    0,
    `I put three small pieces of ice on a plate. They came from the same tray and looked about the same size. I left one piece alone. I broke the second piece in half. I put the third piece in a clean bag and hit it with a wooden spoon until it looked like snow.
My little sister came to the table to watch. She wanted to know which piece would turn to water first. I gave her a pencil and asked her to draw a picture of the plate. Then we waited for five minutes and looked again.
There was a little water around each piece. The pile of snow was much smaller than before. Some of the tiny bits had gone away and left drops on the plate. The whole piece of ice still had four sharp corners and a flat top.
We talked about the parts of the ice that touched the warm air and the plate. When we broke a piece in half, we made two new flat sides. When we broke it into many parts and spread them out, we made many more sides where heat could reach the ice.
My sister asked if the result would be the same on a cold plate. We put a second plate in the fridge and filled the ice tray again. On the next page of her book she drew two large circles. Above one she wrote "warm" and above the other she drew a small blue star to remind us which plate to use.`,
  ),
  page(
    "3-shadows",
    "The Shadow Calendar",
    3,
    1,
    `There is a small brass screw in the middle of our school yard. Every sunny day at the same time, a student stands a wooden pole on the screw and marks the end of its shadow with chalk. A second student measures the distance from the screw to the mark.
At first the numbers in our book seemed to change very little. Some days the chalk mark was so wide that we could not agree on an exact measurement. We began using a narrow pencil to mark a strip of paper held in place with two stones.
After a few weeks a pattern appeared. The shadows were growing shorter as summer approached. We could see the change even more clearly when we drew a graph with the date along the bottom and the length of the shadow up the side.
Our teacher brought a lamp into the classroom and asked us to make a model of the yard. We used a pencil for the pole. When the lamp was low, the shadow reached almost to the edge of the table. Raising the lamp made the shadow shorter, although the pencil stayed in exactly the same place.
Some dates in our book are still empty. On those days a thick layer of cloud covered the sky. We could have guessed the missing lengths by looking at the marks on either side, but we wanted to remember which measurements we had actually made. We drew a little cloud in each empty space and left the numbers for another year.`,
  ),
  page(
    "3-echo",
    "Listening to the Hall",
    3,
    1,
    `Our drama group had a problem with the new hall. An actor standing on the stage could speak quite softly and still be heard in the last row. Yet when several actors spoke quickly, the audience found it difficult to follow the conversation. The words seemed to run into one another.
We visited the building on a quiet morning and made a recording of a single hand clap. The sharp sound was followed by a much softer sound that took a surprising length of time to disappear. On a screen we could see the recording rise suddenly and then fall away in a long uneven slope.
Sound from the stage reaches a listener by several routes. Some travels directly through the air. Some reaches the walls or the ceiling first and returns to the room. These reflections travel different distances, so they arrive at slightly different times.
The caretaker helped us hang a heavy curtain across the rear wall. We recorded another clap from the same position and compared the two recordings. The second sound faded sooner. We repeated the test with the curtain folded back to make sure that the difference had not come from a change in the position of the microphone.
Our final test required a larger group of volunteers. We invited two classes to sit in the hall while the actors read a short scene. The audience itself changed the sound of the room. By the end of the afternoon we had found a position for the curtain that allowed even the quickest jokes to reach the back row.`,
  ),
  page(
    "3-seed",
    "The Missing Seedlings",
    3,
    2,
    `The most interesting feature of our germination experiment was an empty rectangle near the centre of the greenhouse. Every tray around it contained a respectable number of seedlings, yet the soil in that particular tray remained entirely undisturbed. Someone suggested that we had forgotten to plant it.
Our records suggested otherwise. Each packet had been weighed before and after sowing, and the difference was consistent with the number of seeds assigned to the tray. We carefully removed a little soil from one corner and discovered several seeds at the expected depth.
The experiment had been designed to compare three mixtures of soil. For convenience, we had placed all the trays containing a particular mixture together. This arrangement made watering straightforward, but it introduced a difficulty that became apparent when we examined the greenhouse more closely.
A narrow strip of shade moved across the benches during the afternoon. Beneath one bench, a warm pipe passed within a few centimetres of the trays. At the far end of the room, an imperfect window admitted a steady current of cold air. Any difference between our mixtures might equally well have been a difference between their locations.
We repeated the experiment with smaller trays distributed across the room according to a random plan. This time we recorded temperature and moisture alongside the daily counts. The mysterious rectangle produced healthy seedlings in two mixtures and very few in the third. Elsewhere, the same mixture performed rather well. What had begun as a simple comparison had become a much more interesting investigation of the conditions under which each mixture worked.`,
  ),
  page(
    "3-uncertainty",
    "Reading the Scale",
    3,
    2,
    `A balance in the workshop displays four digits after the decimal point. This remarkable precision encourages visitors to copy every digit into their notebooks, even when the final two are changing almost continuously. A passing trolley, a draught from the doorway or the warmth of a recently handled sample can influence the reading.
During a training session, we asked twelve observers to weigh the same metal cylinder independently. Each observer followed the instructions printed beside the balance and recorded a single value. The resulting measurements occupied a narrow range, although no two observers had written exactly the same number.
We then introduced a second cylinder whose mass had been established independently. The readings for this reference object were equally close together, but their average lay consistently above the reference value. Repeating the measurement more often would have given us a better description of the discrepancy without explaining its origin.
An inspection revealed a small deposit on a removable part of the instrument. After cleaning and adjusting the balance according to its instructions, we repeated both sets of observations. The scatter remained approximately the same, while the discrepancy for the reference cylinder became considerably smaller.
Our final report included a description of the procedure, the range of repeated observations and the result of the reference check. We also recorded the room temperature and the time allowed for each sample to settle. Anyone attempting to reproduce the experiment would need those details far more urgently than they would need a beautifully printed column of digits whose significance had never been established.`,
  ),
  page(
    "4-station",
    "The Old Station",
    4,
    0,
    `Our town has two stations. The new one has a glass roof and a shop that sells tea. The old one has a red roof and a garden full of roses. No trains stop there now. On Sundays the doors are open and you can go inside to see how people used to travel.
My grandfather took me there last week. He showed me a little window where his father once sold tickets. There was a clock on the wall and a heavy black pen on the desk. Under the desk we saw a box full of small cards in many colours.
Each card had the names of two places on it. When someone bought a ticket, the man at the desk put the card into a machine to mark the date. Grandfather showed me how to pull the long handle. The machine made a loud noise that made us both jump.
In the next room we found a photo of a group of men standing by a train. One man was holding a flag. Another had a large bag over his shoulder. A small boy sat on a box at the edge of the picture and looked down at his shoes.
Grandfather pointed to the boy. He told me that his mother had bought him new shoes for the visit. He had been so proud of them that he forgot to look at the camera. We took a picture of the photo to show my mother when we got back home.`,
  ),
  page(
    "4-letters",
    "Letters from the Mill",
    4,
    1,
    `A box of letters arrived at the local museum last winter. Most of them had been written by a young woman who left her village to work in a cotton mill. Her family kept the letters in a biscuit tin and carried them from house to house for several generations.
The first letter describes the journey. She had travelled with a cousin on a cart loaded with sacks of grain. At the entrance to the town they stopped to ask for directions and spent their last small coins on a loaf of bread and two apples.
Later letters contain lists of prices, descriptions of the room she shared with three other workers and careful accounts of the money she sent home. She rarely described the machinery. Her sister had once worked in the same building and already knew the names of the machines and the sounds they made.
For our exhibition we placed the letters beside a plan of the mill and a book in which the owner recorded the wages paid each Friday. The figures did not always agree. A line near the end of one letter explained that the cost of a broken tool had been taken from her pay.
We have left a space in the exhibition for the replies. None have yet been found, although the young woman often mentioned them. From her answers we know that the family had trouble with a neighbour's sheep, that her brother wanted to buy a violin and that someone at home made a particularly fine plum cake.`,
  ),
  page(
    "4-square",
    "A Square Changes Shape",
    4,
    1,
    `In the oldest picture of our town square, a row of trees stands where the bus shelter is today. Behind the trees there is a low building with a wide entrance. For many years the picture was labelled "The Old Market", although nobody could remember seeing a market in that building.
A group of students decided to look into the question. They began with a map in the town library. The map showed the outline of the building clearly, but the only words written inside it were too small to read. A larger copy revealed the letters used for a public wash house.
The students then searched the local paper for notices about the square. They found an announcement inviting families to bring their washing on Monday mornings. A second notice explained that the building would close for repairs to the roof. Both notices appeared several years before the photograph was taken.
A more recent newspaper contained a picture of a crowd outside the same entrance. This time there were baskets of vegetables on the ground and a sign giving the price of eggs. The article explained that traders had moved indoors while the usual market street was being paved.
The students wrote a new label that gave both names and the dates for which they had evidence. They also included a question about the trees. A visitor who read the label the following week brought in a photograph of her mother planting one of them on the day the wash house first opened.`,
  ),
  page(
    "4-ledger",
    "An Inventory of Ordinary Things",
    4,
    2,
    `The inventory of a coastal household, compiled shortly after the death of its owner, occupies seven densely written pages. A clerk moved from room to room, recording the furniture, tools and portable possessions that might reasonably be offered for sale. Beside each entry he placed an estimate of its value.
At first glance the document appears to provide an unusually complete description of domestic life. We can establish how many chairs stood in the kitchen, identify the material of the best tablecloth and calculate the considerable proportion of the household's wealth represented by a single large copper vessel.
There are, however, conspicuous omissions. The inventory contains no reference to the fishing equipment mentioned repeatedly in the owner's correspondence. A partnership agreement, preserved in a different collection, explains that the equipment belonged jointly to several families and was kept in a shed beside the harbour.
Other absences are harder to interpret. A collection of children's drawings might have been treasured by the family and entirely overlooked by a clerk whose immediate responsibility was to establish a monetary value. A borrowed instrument might have been returned to its owner before the inventory was drawn up.
For the historian, the document becomes considerably more useful once the circumstances of its production are understood. Its meticulous description of saleable goods offers an opportunity to compare households across the district. Its silence about the objects exchanged between neighbours suggests a different investigation, one that might begin with letters, accounts of repairs and the occasional legal dispute over a boat that nobody wished to admit owning.`,
  ),
  page(
    "4-names",
    "A Street with Four Names",
    4,
    2,
    `Tracing the history of a single address can be unexpectedly complicated in a city whose streets have been renamed several times. The house now known as 18 Orchard Road appears under four different descriptions in the municipal records, and for a brief period it seems to have possessed two numbers simultaneously.
The earliest description identifies the property by its relationship to a public well. A later document refers to the occupation of the tenant and the position of the house relative to a neighbouring workshop. Neither description would be especially helpful to a visitor unfamiliar with the district.
A series of insurance plans supplied the first reliable connection between these accounts. The plans recorded the materials used in each building and the location of external staircases. An unusually narrow courtyard, accessible through an arch beneath the upper storey, remained recognisable even after the workshop had been demolished.
The discrepancy in the numbering required a different explanation. When the city extended the road across a former orchard, the authorities introduced a new sequence of numbers beginning at the railway station. The postal directory adopted the change immediately, while the department responsible for collecting rates continued to use its existing ledgers until the following spring.
We recorded each address with the dates and sources in which it appeared. This arrangement allowed visitors to search the collection using the description they had encountered in a family document. It also made visible a small administrative disagreement that had caused several generations of researchers to look for a second house on the opposite side of the road.`,
  ),
  page(
    "5-pool",
    "A Pool Between the Rocks",
    5,
    0,
    `When the sea goes out, a small pool stays behind on the rocks below our house. It is round at one end and narrow at the other. A long piece of green weed hangs over the edge like a curtain. On a still day I can see right down to the sand.
I like to sit on a dry rock and wait. At first the pool looks empty. Then a small shell begins to move across the sand. Two thin legs appear under it, followed by two more. A little crab is carrying the shell on its back.
Near the middle of the pool there is a dark stone with a hole in it. A fish hides in the hole when my shadow falls across the water. If I move back a little, the fish comes out again. It has a line of black spots along each side.
My friend brings a book and draws the things we see. She has a page of shells and another page of fish. Today she is trying to draw the way the light moves over the sand. It changes every time a drop of water falls from the weed.
Soon the sea begins to come back. A small wave runs over the low end of the pool. The fish swims out through the gap and the crab stops moving. We close the book and walk up the steps to the house. Tomorrow the pool will be there again, but we may find a different fish inside.`,
  ),
  page(
    "5-orchard",
    "A Night in the Orchard",
    5,
    1,
    `We set out for the orchard just as the last light was leaving the fields. Each of us carried a folded chair, a warm coat and a notebook. Our plan was to spend an hour listening to the sounds that began when the daytime visitors had gone home.
The first sound came from a gate that someone had forgotten to fasten. It tapped against a wooden post at irregular intervals. We closed it carefully and returned to our chairs. For a few minutes the only sound was the movement of leaves above our heads.
Then something small began to travel through the dry grass beside the path. We heard a series of quick steps followed by a long pause. Whatever it was seemed to be stopping at every fallen apple. I drew a line across my page to show the direction of its journey.
Farther away, a bird called twice from the trees along the stream. Another answered from somewhere above the old wall. We tried to mark both positions on a map, but the second call was so faint that we could not agree on its distance from the path.
When the hour was nearly over, a bright patch of moonlight appeared between the branches. In the grass below it stood a large brown rabbit with one ear folded down. It took a bite from an apple and moved on to the next tree. I added a small question mark beside the line in my notebook and drew a picture of the rabbit underneath.`,
  ),
  page(
    "5-river",
    "After the River Rose",
    5,
    1,
    `For three days the river covered the lower path through the woods. From the bridge we watched brown water move between the trunks of the willows. A branch caught in the railings collected a growing bundle of grass, leaves and the occasional bright piece of plastic.
A week later the path opened again. The surface looked different. Where there had been dark soil, a thin layer of pale sand covered the ground. Small ridges ran across it in a pattern that reminded me of the beach at low tide.
On the inside of a bend, a new bank of gravel reached several metres into the stream. The stones nearest the water were smooth and wet. Higher up, among the smaller stones, we found pieces of bark and a few seeds with wings shaped like narrow blades.
We took photographs from the same places where we had stood at the beginning of the month. Comparing the pictures helped us see a change we had missed on our walk. A tree on the opposite bank now leaned over the water, with part of its root system hanging in the air.
By early summer a line of small plants had appeared along the edge of the sand. Their leaves caught the light whenever the wind came down the valley. We returned with our camera and added another photograph to the collection. The line of plants made a remarkably clear record of the place where the river had come to rest for a few hours in spring.`,
  ),
  page(
    "5-canopy",
    "A Second Landscape",
    5,
    2,
    `From the path beneath the trees, the forest appeared almost uniformly green. A succession of overlapping branches concealed the sky, and the occasional shaft of sunlight illuminated a patch of fern or the polished surface of a fallen leaf. It was difficult to imagine the variety of conditions a few metres overhead.
A raised walkway provided an opportunity to examine the canopy at close quarters. On the upper surface of a horizontal branch, a shallow accumulation of dead leaves had collected between two ridges of bark. Several small plants had established themselves in this unlikely garden, their roots extending through a dark mixture of fragments and fine organic matter.
The underside of the same branch was comparatively bare. A few delicate threads of web stretched across a crevice, and a line of ants followed the sheltered edge towards the trunk. Beyond the reach of the walkway, a broken limb admitted enough light to support an especially dense cluster of leaves.
We returned shortly after a shower. Water still fell steadily from the outermost branches, although the path below had begun to dry. Small reservoirs remained in the forks of the trees, reflecting pieces of sky that shifted whenever a bird landed nearby.
Our guide invited us to choose a single branch and describe every distinct surface we could identify. By the time we had finished, the apparently uniform ceiling above the path had acquired slopes, exposed ridges, sheltered valleys and temporary pools. I found myself wondering how different the same landscape would appear to an animal small enough to live inside a split in the bark.`,
  ),
  page(
    "5-dune",
    "The Moving Edge",
    5,
    2,
    `At the northern end of the beach, a low ridge of sand separates the open shore from a meadow. Its outline is familiar enough to anyone who walks there regularly, yet photographs taken over several seasons reveal a remarkable amount of movement beneath that familiar shape.
During a spell of dry weather, fine grains travel close to the surface in short, irregular flights. A piece of driftwood interrupts their progress, and a narrow tongue of sand develops on its sheltered side. By the following morning the wood may be almost entirely concealed, leaving only a dark projection above the new deposit.
Clumps of grass introduce a more complicated pattern. The leaves bend under the pressure of the wind and rise again as it weakens. Between their stems the surface is comparatively quiet. A series of small mounds develops, each with a shape that reflects the arrangement of the surrounding vegetation.
In winter, waves occasionally reach the base of the ridge and remove a section in a single afternoon. The exposed face reveals layers of different colours, interrupted here and there by the remains of plants or a line of small shells. Within days the sharp edge begins to soften.
We have been following these changes from a fixed point beside the entrance to the meadow. Each photograph includes a fence post of known height and a distant headland that helps us align the view. The resulting sequence makes a curious film. The grass appears to breathe, the beach advances and retreats, and the ridge travels slowly across the frame.`,
  ),
  page(
    "6-minute",
    "Ten Minutes After Lunch",
    6,
    0,
    `I used to keep a long list of things I wanted to learn. At the top of the list was drawing. I had a box of pencils and a book of clean white paper. Both stayed in a drawer because I could never find a whole afternoon to sit down and draw.
One day I put a pencil and a small card beside my lunch. When I finished eating, I drew my cup. The handle was too big and the bottom was flat. I wrote the date on the back of the card and put it on the shelf above my desk.
The next day I drew the same cup from the other side. This time I looked at the shape of the space inside the handle. I could see a little piece of the window through it. I drew that piece first and added the rest of the cup around it.
After a week I had seven pictures. I put them in a row and asked a friend to pick the one she liked best. She chose the first one. She said it looked like a cup that could hold enough tea for a very cold day.
I still draw for ten minutes after lunch. Sometimes I draw a shoe or a leaf or the view from my chair. On a busy day I draw a single line around my hand. The box of pencils is nearly empty now, and I have filled the first book with little cards of many different colours.`,
  ),
  page(
    "6-names",
    "Learning Names",
    6,
    0,
    `When I joined the walking club, I was worried about learning all the names. There were twenty people in the group. Everyone seemed to know everyone else. On my first walk I smiled a lot and hoped that nobody would ask me to pass a message to another person.
The next week I decided to learn two names. I walked beside a woman who carried a yellow bag. Her name was May and she liked to grow beans. We talked about her garden until we reached the bridge. Then she introduced me to her friend Joe.
At the end of the walk I said goodbye to May and Joe. On the bus home I tried to remember one thing each of them had told me. May was going to build a new fence. Joe was looking for a home for three small cats.
The following Sunday I asked May about the fence. She laughed and told me that Joe had come to help her build it. He had brought one of the cats with him. The cat was now living in the little room at the back of her house.
By the end of the summer I knew every name in the club. I also knew who liked a fast walk and who always stopped to look at birds. When a new person came to join us in the autumn, I walked beside him for the first mile. At the bridge I asked him if he would like to meet my good friend May.`,
  ),
  page(
    "6-feedback",
    "A More Useful Question",
    6,
    1,
    `When I finished the first draft of a short talk, I sent it to three friends and asked what they thought. All three replied within a day. One said it was interesting, one said it was clear and the third suggested a different colour for the opening slide.
I was pleased with their replies until I tried to improve the talk. I still had no idea whether the example in the middle made sense or whether the ending arrived too suddenly. I had asked my friends to judge the whole thing when I really needed help with two small decisions.
For the second draft I tried a different approach. I invited a colleague to listen while I gave the talk in an empty meeting room. I asked her to raise a hand whenever she heard a word that someone outside our department might find confusing.
Her hand went up four times in the first minute. Two of the words were easy to replace. The other two described ideas that mattered to the rest of the talk, so I moved the example closer to the beginning and used it to explain both terms.
A week later I gave the talk to a group of new staff. Afterwards I asked them which part they would remember when they went back to their desks. Several people mentioned the example. One person suggested a simpler way to draw the diagram that went with it. I wrote down the suggestion and the exact question that had helped me find it.`,
  ),
  page(
    "6-rehearsal",
    "A Quiet Rehearsal",
    6,
    1,
    `The hardest part of learning a new piece of music used to be the moment when I made a mistake. I would stop, turn back to the first page and play the whole piece again. By the end of an hour I knew the opening beautifully and could barely play the last eight bars.
My teacher asked me to bring a packet of small paper markers to our next lesson. We put one beside each place where I had stopped during the week. There were only five of them, and three were on the same page.
We chose the shortest passage and played it slowly enough for me to notice where my fingers were going. The difficulty began a little earlier than I had expected. I was holding one note so long that my hand had no time to move into position for the next one.
For the rest of the week I began each session with a different marker. Once I could play the passage comfortably, I added a few bars on either side. This gave me a chance to practise arriving at the difficult part and leaving it without a pause.
On Saturday I put the markers away and played the piece from beginning to end. I still missed a note near the middle, but this time I knew exactly where I was. I kept the rhythm going and joined the tune again a beat later. For the first time in several weeks I heard the final chord before the kitchen clock struck nine.`,
  ),
  page(
    "6-decisions",
    "A Record of Decisions",
    6,
    2,
    `Several years ago I began keeping a record of decisions whose consequences would take some time to become apparent. The first entry concerned a proposal to move my workshop into a larger building on the outskirts of town. I was reasonably confident that the additional space would justify the longer journey.
Before signing the agreement, I described an ordinary working day as I imagined it would unfold in the new building. I included the time spent travelling, the number of visitors I expected and the kinds of work I hoped to undertake once I had room for a second bench.
Six months later I returned to the entry. My estimate of travelling time was remarkably accurate. My expectations about visitors were considerably less reliable. People who had previously called in on their way to the market rarely made a separate journey to discuss a small repair.
The additional bench, meanwhile, had acquired a purpose I had never considered. A neighbouring craft worker rented it on two mornings a week, bringing a useful collection of tools and a willingness to share the cost of deliveries. This arrangement accounted for much of the financial success of the move.
Without the original record, I suspect I would have credited myself with anticipating the arrangement. Reading my own predictions made it possible to distinguish the parts of my reasoning that had proved dependable from the advantages that had emerged by chance. When the next opportunity to expand appeared, I asked several customers about their journeys before I even arranged to see the building.`,
  ),
  page(
    "red-bag",
    "The Red Bag",
    7,
    0,
    `My aunt travels with one red bag. It is small enough to fit under a seat, and the handles are long enough to go over her shoulder. She has carried it on every trip we have taken together.
Last spring we went to see my cousins by the sea. I had a large case with wheels. At the foot of the station steps, my aunt offered to take one end. We climbed the stairs together, a step at a time.
On the train I asked how she chose what to pack. She opened the bag and let me look inside. There was a clean shirt, a pair of dark trousers, a little box of soap and a book. I could see a row of socks along the bottom.
"Where is your coat?" I asked.
She pointed to the coat I was sitting on.
I had a coat in my case and a jacket on my lap. I folded the jacket and put it away.
At the end of the week I put all the clothes I had worn on one bed and the rest on the other. The second pile was much bigger. I could have left half my things at home.
I still take a large case when we go to the coast. On the way out it holds two small bags and a lot of air. On the way back there is just enough room for the jars of plum jam my cousins make in their garden kitchen.`,
  ),
  page(
    "paper-birds",
    "A Lesson in Folding",
    8,
    0,
    `On my first day at the club, I sat beside a boy who could make a bird from a square of paper. He made three while I was still trying to get the corners of my square to meet.
"Slow down," I said. He put his hands under the table.
That was even worse. Now I had no idea what to do next.
Our teacher came over with a sheet of paper that was blue on one side and white on the other. She gave it to the boy and asked him to make another bird. Each time he made a fold, she asked him to stop and tell me which colour he could see.
Soon I had a little white boat with a blue sail. So did he. We turned our boats over and pulled the ends apart. Two wide wings rose from the middle. I bent one end down to make a head.
The next week a girl asked me to show her how to make a bird. I got two sheets of coloured paper from the box. Then I remembered the hard part.
She sat opposite me. Her left hand was on the same side as my right.
"Would you like to sit on this side of the table?" I asked.
She came round and sat next to me. Now when I turned my paper to the left, she could turn hers the same way. We put our birds on the window sill to watch the rain.`,
  ),
  page(
    "chair-round",
    "One More Chair",
    9,
    0,
    `There are six chairs in the yard behind our house. Five are green and one is yellow. They used to stand in a neat row against the wall, facing the afternoon sun.
My father likes to sit out there after work. He reads the paper and drinks a cup of tea. Sometimes a friend comes by and sits down too. They can spend an hour together without saying much.
When my sister came home with her new baby, we moved the chairs into a circle. That way we could all see the baby on the rug. We spent most of the summer out there, passing cups of tea and taking turns to hold him.
In October my sister went back to her own house. The rug went with her. The chairs stayed in a circle.
One evening I found my father in the yellow chair with his paper on his knee. Three boys from the street were sitting across from him. One had a football under his arm. They were talking about the empty lot at the end of the road.
The boys wanted a place to play. My father knew the woman who owned the land. He went inside to call her.
While we waited, the smallest boy drew a plan in the dust with his finger. He left a space for the old apple tree.
"Is she coming over?" I asked when he came back.
He handed me his cup and went to the kitchen for another chair.`,
  ),
  page(
    "contour-walk",
    "The Road Above the Road",
    7,
    1,
    `From the balcony of our room we could see a white bus climb the opposite hillside. It went left until it disappeared behind a stand of trees, then came out of the trees a little higher up, travelling right. By the time we finished breakfast it had crossed the face of the hill four times.
We were due to catch that bus on its return journey. Our host drew a line on the paper tablecloth to show us how to reach the stop. The line went straight up the hill.
"How long will it take?" I asked.
"About twenty minutes going up. Allow half an hour to come down."
I thought he had mixed up his directions. Then we crossed the bridge and found the first flight of steps.
A low wall ran along one side of the path. Every few metres there was a break in the wall and a narrow opening between two houses. Looking through the first opening, I could see a woman washing a blue car. Through the second I saw the roof of the car, already dry in the sun. A few steps later I could see right over the house to the river.
The path crossed the road at a bend. Here we found a bench and a sign with a picture of a bus. We still had ten minutes to wait. I took out my map and traced the long curves of the road with a finger. Our path was a thin dotted line, hardly longer than my thumbnail.
That afternoon we got off at the same bend. Going down, we faced the valley. At each opening in the wall we stopped to pick out some new detail in the view. There was the bridge, there was our balcony, and there, tucked under the arch of the bridge, was a little beach of smooth white stones.
It took us forty minutes to get home. We spent the last ten trying to find the way down to the beach.`,
  ),
  page(
    "margin",
    "The Question in the Margin",
    8,
    1,
    `At the end of our first drawing class, the tutor collected our sketches and handed them back in a different order. My drawing of a bicycle went to a tall man in a green shirt. I received a pencil study of a kitchen chair.
"Write a question in the margin," said the tutor.
I looked at the chair. It had a woven seat and four solid legs. Someone had spent a great deal of time on the pattern of the weaving. I wanted to ask how long it had taken, but the tutor had already ruled out questions about time and materials.
I turned the page sideways. Now the chair seemed to be falling towards me. I noticed that one of its back legs ended well above the line of the floor. Was the chair standing on a step?
Across the room the man in green was turning my bicycle upside down.
When we got our drawings back, I found a small arrow pointing to the front wheel. Beside it was a question in neat block letters. "Could you turn left?"
I had drawn the wheel so close to the frame that the two appeared to be welded together. I had also spent most of the afternoon getting the spokes right.
On the way home I stopped beside a row of bicycles and looked at the space behind each front wheel. I tried to remember what I had seen when I first sat down to draw. I could picture the bright metal rim and the little brass cap on the valve. Of the space behind the wheel I had no memory at all.
For our next class we had to draw a pair of scissors. I opened mine halfway and put them on a sheet of dark paper. The first shape I drew was a thin dark triangle. It took me a moment to realise that I had begun with the bit of the picture I would usually have left blank.`,
  ),
  page(
    "handover",
    "A Useful Handover",
    9,
    2,
    `Consider a message left on the desk of a theatre manager at the end of a busy shift. "The chairs have been arranged, and the photographer has called." Both statements may be perfectly accurate. Yet the colleague who takes over the desk has almost as much work to do as if the message had never been written.
The difficulty lies in deciding what counts as a finished task. For the person who moved the chairs, the work ended when the last chair was in position. For the person responsible for opening the doors, the important question is whether the arrangement corresponds to the seating plan used to sell tickets. An extra row at the front could be a considerable inconvenience.
A useful handover makes the basis for that decision available to the incoming colleague. "The chairs match the plan dated 6 May. The revised plan is still awaiting approval." The colleague can now identify the relevant document and knows which development would justify a further inspection.
The message about the photographer presents a different problem. A telephone call is an event, and an event can generate obligations on either side. Perhaps the photographer promised to send a price list. Perhaps the manager agreed to confirm a booking before noon. In the absence of that distinction, two conscientious people could spend the morning waiting for each other.
There is a temptation to deal with such ambiguities by requiring a detailed account of every conversation. This introduces a cost of its own. The incoming colleague must then reconstruct the sequence of decisions from a collection of accounts written at different times, some of which may have been superseded.
A more economical approach is to begin with the next decision. Who is expected to make it? What information will that person need, and when will it become available? If a short entry answers those questions, the full correspondence can remain in the project file, where it is available to anyone who needs to examine the reasoning in greater depth.`,
  ),
  page(
    "missing-bend",
    "Where the River Turns",
    7,
    1,
    `The woman at the bicycle shop drew a large cross on our map. "This is where people get lost," she said. The cross covered a bend in the river and a section of the old railway line. On either side of it, a green path followed the water for miles.
I asked if there was a sign.
"There are seven," she said.
For the first hour we rode along a wide bank of short grass. Down below us, two men in a flat boat were lifting baskets out of the water. A dog ran along the opposite bank, barking each time a basket came up. We could hear it long after the boat had vanished behind us.
At the first village we stopped for bread. The baker sliced a round loaf into four thick pieces and wrapped them in a clean paper bag. He asked where we were going. When I told him, he leaned over the counter and marked a second cross on the map, directly over the first.
"Keep the water on your right," he said.
It seemed a simple instruction. The river was on our right when we left the village, and it was still there when we reached a narrow iron bridge. Six signs on a wooden post pointed across the bridge. The seventh, much older than the others, lay face down in the grass.
A gravel track continued along our bank. We took it.
Within a few minutes we were riding between two high fences. The river had grown strangely quiet. A long strip of green weed floated on the surface, keeping pace with us until a gust of wind blew it back towards the bridge. Ahead of us stood a pair of heavy wooden gates.
We had followed a canal.
From the top of the bank beside the gates we could see what had happened. The river turned sharply away just before the bridge. The canal went straight on, taking the eye with it. On our small map the two strips of blue were hidden under a heavy patch of black ink.
We sat on the grass and ate our bread. My companion took a pencil from the pocket of his jacket and drew the junction on the back of the paper bag. He put in the bridge, the gates and the long fences. Then he added a little square for the place where we were sitting.
To get back to the river we had to retrace our steps almost to the village. A path slipped behind a row of sheds and went down through a tunnel beneath the railway. Beyond the tunnel we found a woman hanging sheets on a line. She lifted a corner of a sheet so that we could ride under it.
"Did you enjoy the locks?" she asked.
We agreed that we had.
The rest of the ride was easy. We reached the town in time to return the bicycles and catch the evening train home. While the woman at the shop checked the tyres, I showed her the drawing on the bag. She asked if she could keep it.
A year later I went back with my brother. There was a new map on the wall behind the counter, drawn in bright colours on a large sheet of card. I recognised the line of the fences and the little square by the gates. Someone had added a bench beside it.
The woman handed us a copy of the map. This time the route divided at the sheds. One line led through the tunnel and on towards the town. The other ended at the wooden gates, beside a small drawing of a loaf of bread.
"Which way do you want to go?" she asked.
My brother looked at his watch. We had the whole day ahead of us. He pointed to the bench.`,
  ),
  page(
    "trial-index",
    "Testing an Index",
    8,
    2,
    `An index offers a curious problem for the teacher who wishes to assess it. Its most conspicuous features are easy to inspect. Entries should appear in alphabetical order, references should lead to the promised pages, and related terms should receive consistent treatment. A diligent student can satisfy each of these requirements and still produce an index that leaves a reader stranded.
To see how this might happen, imagine a short handbook for the tenants of an apartment building. The handbook describes the responsibilities of the caretaker, explains how to arrange a repair and specifies which alterations require permission. It also contains a detailed account of the procedure for obtaining a replacement key.
A student working directly from the handbook might place the last item under "replacement" and supply a second entry under "keys". A tenant standing outside the building with a bag of shopping might look under "lost", "locked out" or even "emergency". The difference is partly a matter of perspective. The writer knows the name of the service that will resolve the difficulty. The tenant knows the circumstances in which the difficulty arose.
One way to bring these perspectives into the classroom is to divide the work between two groups. Give the first group the handbook and ask each member to compile an index. Give the second group a description of the building and a set of incidents that might occur there. Ask each member to write down the first few words they would look for in an index after each incident.
Keep the groups apart until both have finished. A brief conversation about the task can easily supply the second group with precisely the vocabulary whose absence makes the exercise interesting. Even the wording of an incident deserves attention. A description that begins with the phrase "You need a replacement key" gives away much of the answer.
When the groups meet, invite each reader to work through one incident using an unfamiliar index. A partner can record the sequence of entries consulted, including any unsuccessful attempts. The sequence matters because a reader who finds the answer on the third attempt may have followed a helpful cross reference or simply abandoned two unproductive lines of enquiry.
At this stage an apparent solution often presents itself. Why not include every expression suggested by the readers? In a short exercise this may be quite feasible. In a substantial handbook, however, the resulting list can make it difficult to distinguish a promising entry from a collection of marginally relevant ones. An entry for emergencies that directs the reader to thirty separate pages offers little assistance in deciding which page to turn to first.
Ask the students to revise their indexes within a fixed allowance of space. They may add a heading, subdivide an existing entry or replace a string of page numbers with a reference to a more informative heading elsewhere. Each addition carries a small cost. To make room for it, the student must identify an entry whose removal is unlikely to inconvenience a reader.
A second trial requires fresh readers. Those who took part in the first round have already acquired some knowledge of the handbook, and their success may reflect that familiarity. If another class is available, the two classes can exchange materials. Otherwise, reserve several incidents for the final round and acknowledge the limits of the comparison.
The most revealing part of the assessment may be a short account of a single revision. Ask the student to reproduce the original entry, describe the difficulty a reader encountered and explain the reasoning behind the change. A thoughtful account will also identify a circumstance in which the earlier version might have served someone better. That qualification gives the teacher a useful indication of the student's ability to weigh competing demands on a very small piece of printed space.`,
  ),
  page(
    "voice-room",
    "The Voice in the Back Room",
    9,
    1,
    `When the woman from the museum came to collect my mother's sewing machine, she brought a sound recorder. She set it on the table between the two spools of black thread and asked if we could shut the window. Outside, a man was trying to start a van.
"I thought you wanted the machine," I said.
"We do. I'd like to hear it first."
I pulled out the chair and sat down. The seat was so low that my knees came up against the underside of the table. Mother had always sat on a cushion, a hard round thing covered in green cloth. I found it in the cupboard with the spare parts and the little oil can.
The woman introduced herself as June. She asked me to say my name and the date, then turned the recorder towards the wheel. I put my feet on the iron plate and gave it a push. The wheel made half a turn and stopped.
"You have to start it by hand," said a voice behind us.
My brother Daniel was standing in the doorway with a tray of tea. He put the tray down on a stack of old pattern books and reached across my shoulder. With a quick pull on the rim he set the wheel spinning. My feet picked up the movement and the familiar rattle filled the room.
For a few seconds I was ten years old again, lying on the floor with a box of chalk, drawing houses on the underside of the table.
June let the machine run for a minute. Then she asked if we had anything to sew. Daniel produced a pair of trousers from a bag behind the door.
"I brought these over for Mum in March," he said. "She kept telling me she'd get round to them."
Mother had moved into a small flat near the park in April. She had taken her radio, her books and an electric kettle that switched itself off halfway through a boil. Everything else was ours to sort out. We had been at it for six weekends.
I turned up one leg of the trousers and pinned it in place. June moved the recorder closer. This time there was a soft, regular knock beneath the rattle, and every so often a sharp click as I lifted the foot to ease the cloth round a corner.
"That's the bit I remember," Daniel said. "That little pause."
He used to do his homework at the far end of the table. If he needed help with a sum, he would wait for the click before asking. Mother could carry on a conversation while she worked, but she drew the line at long division.
June asked if she could record that story. Daniel looked at me as if I might know the answer. I took a pin out of my mouth and told him to ask for a share of the profits.
He began again, this time in a deep, careful voice I had last heard at his wedding. He described the room, gave the dimensions of the table and explained the purpose of the iron plate. By the time he got to the homework he had forgotten the click.
June thanked him and packed away the recorder. Two men came up the stairs with a wide strap and a roll of blankets. We stood on the landing while they took the machine down, one slow step at a time. At the bottom they had to take the front door off its hinges.
That evening I called Mother to tell her how it had gone. She was pleased about the door. For years she had wanted someone to attend to the bottom hinge.
"Did they take the drawer?" she asked.
I looked at the empty space under the window. There had been a shallow wooden drawer on either side of the machine. I remembered seeing both of them wrapped in a blanket.
"The little one," she said. "The one your father made."
Under the lip of the table, just above the place where Daniel used to sit, my fingers found a small brass knob. I pulled it and a narrow tray slid out. Inside were a dozen coloured pencils, a school ruler and a folded sheet of paper.
On the paper was a list of names. Beside each name Mother had written a number and a short description in pencil. "Mrs Bell, two inches, both sleeves. Mr Patel, one inch, left leg only." Halfway down the page I found my own name, followed by the words "leave room".
I read the entry aloud. Mother laughed so hard that I had to wait for her to catch her breath.
"You were growing like a bean," she said. "I used to put a whole winter's worth of hem in your skirts."
The next morning I rang June. I wanted to know whether the museum would like the drawer as well. She explained that the table was staying with us. They had a photograph of it in the room and very little space in the exhibition. Then she asked if Mother would be willing to come in and listen to the recording.
On Tuesday the three of us took the bus into town. Daniel had finished the second leg of his trousers by hand and was wearing them for the occasion. Mother noticed the difference between the two legs before we had even reached the bus stop.
At the museum June led us into a back room with a long window overlooking a yard. She gave Mother a pair of headphones and showed her how to adjust the volume. Daniel and I sat opposite her, watching her face.
After a minute she took the headphones off.
"Play it for everyone," she said.
June pressed a button. We heard the van outside the window, my voice giving the date, the first uncertain movement of the wheel. Then came Daniel's voice behind my shoulder, perfectly ordinary and very close.
"You have to start it by hand."
Mother put up a finger. June stopped the recording.
"Can you go back a bit?"
We listened again. Just before Daniel spoke there was a faint double note, almost lost in the noise of the van. I thought it might be a bird. Daniel thought it was the gate.
"That's the tray," Mother said.
She asked June to play it once more. This time I heard it clearly. A cup had slipped against the rim of a saucer as Daniel turned sideways to get through the door.
"Your father used to bring me tea on that tray every afternoon. I could hear him coming all the way up the stairs. He always filled the cups too full."
June reached for the recorder on her desk. She glanced at Mother, who nodded and went on talking. She told us about the afternoon my father had arrived with a tray of empty cups and a wet shirt, and about the time he had tried to carry a birthday cake upstairs with a candle already burning.
An hour later we were still there. Someone had brought us sandwiches. Daniel had taken off his shoes and was sitting with one foot tucked under him, listening to a story about a customer who paid for her alterations in fresh eggs.
On the bus home Mother asked what would happen to the recording. I told her that visitors would be able to sit beside the machine and listen to a few minutes of it. The rest would be kept in the museum for anyone who wanted to hear more.
"I hope they keep the beginning," she said.
That Saturday Daniel and I went back to finish clearing the house. We took the table apart and carried the pieces down to his car. Before we left, I put the little drawer on the front seat beside him.
At home I found the green cushion in my bag. I set it on my kitchen chair and put the kettle on. Then I rang my brother to ask how much room he had in his kitchen for a very long table.`,
  ),
  page(
    "shade-map",
    "A Map for the Afternoon",
    8,
    2,
    `A class studying the use of public space could begin with a question that appears to require very little investigation. Where, within a short walk of the school, can a group of people sit together in the shade? Give each student a street plan and a pencil. Before anyone leaves the room, ask for a prediction.
The resulting maps are likely to contain a mixture of observations and assumptions. A student who waits for a bus beneath an awning has direct experience of one particular patch of shade. Another may have marked a public garden on the reasonable assumption that a place with mature trees will offer somewhere to sit. A third may have drawn a line along the sheltered side of a familiar street without considering whether it contains a single bench.
These distinctions provide the beginnings of a field study. Collect the maps, keeping a record of the reasons given for each choice, and set them aside. The class will return to them once it has acquired some independent evidence. In the meantime, there is a considerable amount of work to be done on the question itself.
Take the expression "a short walk". A circle drawn around the school on a street plan is a convenient way of setting a limit on the investigation. It can also be misleading. A garden just inside the circle may have its only entrance on the far side of a canal. A square beyond the boundary may be accessible by a direct path through the school grounds. A person setting out on foot experiences the distance along a route.
One possible solution is to specify a starting point, such as the main gate, and agree on a maximum distance along public paths. Mark each route on a copy of the plan. Where two routes lead to the same destination, keep both for the time being. A flight of steps on the shorter route may make the longer one particularly important to some members of the group.
Next consider what it means to sit together. Six individual seats distributed along a promenade could accommodate six people who wished to read quietly. The same seats would be of little use to six people who had come to discuss a book. A pair of benches facing one another across a narrow path might appear ideal until the first party of pedestrians passed between them.
At this point the class has a choice. It can define a particular occasion for the proposed outing, or it can record enough detail to allow several different groups to make their own decisions. The second approach is more demanding. It requires a description of the arrangement of the seats, the space around them and any restrictions on their use. A small sketch may convey much of this information more efficiently than a paragraph of prose.
Shade introduces a further difficulty. The edge of a shadow can move across a bench during the course of a single visit. A photograph taken when the observers arrive could give a very different impression from one taken as they leave. Even the most careful drawing of the position of the shadow is of limited value without a record of the time and date.
Suppose the class decides to investigate places suitable for a reading group that meets for half an hour after lunch. Observers could visit each site at the beginning, middle and end of that period. On each occasion they could mark the shaded portion of each seat on a simple outline drawing. The three drawings would give a prospective visitor some idea of the direction and extent of the change.
There will be afternoons when a passing cloud makes the boundary impossible to identify. Agree in advance on a way to record this circumstance. An empty drawing could otherwise mean that the seat was in full sunlight, that the observer had been unable to make a judgement or that the visit had never taken place. Each interpretation would lead to a different conclusion about the value of a return visit.
Before sending teams to separate destinations, arrange a short exercise in the school grounds. Ask everyone to examine the same seat at the same time and to complete a record independently. Lay the records side by side. If one observer has included the back of the bench in the drawing and another has considered only the surface on which a person sits, the estimates of shade may differ substantially.
Disagreement at this stage is useful. It exposes decisions that the authors of the recording form may have made without realising that a decision was necessary. Revise the form and repeat the exercise with another seat. Retain a copy of the first version so that the class can explain the reasons for the revision when it presents its findings.
The distribution of visits deserves similar care. If each team examines only the sites suggested by its members, a popular square may receive several visits while an equally accessible street is overlooked. Divide the network of paths into sections and assign responsibility for each section. A record of a street on which the team found nowhere to sit is a valuable part of the survey.
When the teams return, give them a large plan on which to assemble their observations. Use a simple symbol for each site and a number that leads to its detailed record. Ask the students to trace the limits of the area they actually examined. Leave any gaps in the coverage visible, even if a continuous band of colour would make a more attractive display.
Now bring out the original predictions. Some differences will have straightforward explanations. The garden may contain ample shade and a splendid collection of benches, with every bench arranged along a sunny wall. Others may require a second look at the records. A student who remembers a sheltered seat on the way to school may be recalling a perfectly accurate observation made several hours before the period under investigation.
A particularly interesting case arises when a prediction identifies a place that the survey missed entirely. Perhaps a covered courtyard is open to the public through an entrance that resembles the doorway of a private house. Check the terms of access before adding it to the plan. Then ask whether other sites with similarly inconspicuous entrances might have escaped attention. The answer may suggest a useful amendment to the instructions for the next survey.
For the final exercise, invite another group to use the map to plan an outing. Give the visitors the same information about the size of the party and the proposed time of the meeting that the observers received. Resist the urge to explain the symbols or to recommend a favourite location. Watch where the visitors look first and note which questions send them back to the detailed records.
Their enquiries may reveal an important omission. A group carrying books might want to know whether the seats have backs. Someone bringing a small child might be concerned about the distance between a bench and a busy road. The class must decide which of these details belong on a map intended for a reading group and which would require a separate investigation.
The finished map should carry a modest statement of its scope. Give the dates of the visits, the hours covered and the conditions under which observations were possible. A visitor consulting the map in a different season can then judge how much confidence to place in a particular entry. A future class will have enough information to repeat the work and to identify changes in the use of the neighbourhood.
There is one last reason to keep the original pencil maps. At the end of the project, ask each student to choose a single mark on the first map and describe what would now be required to justify putting it there. In the distance between that first quick stroke of the pencil and the considered answer lies much of the educational value of the exercise.`,
  ),
];
