/* Demo data. Products: names and photos from a real studio range, sales prices rounded.
   No purchase prices, supplier names or customer data belong in this file. */
var PRODUCTS = [
  // id, German, English, price, category (k = ceramics, g = food & drinks, m = more), stock, minimum, in the till?
  [538, 'Chai Becher', 'Chai mug', 20.9, 'k', 3, 6, 1],
  [519, 'Klassischer Becher gross', 'Classic mug, large', 19.9, 'k', 24, 8, 1],
  [518, 'Eulen-Becher', 'Owl mug', 20.9, 'k', 11, 6, 1],
  [453, 'Einhorn-Becher', 'Unicorn mug', 26.9, 'k', 9, 6, 1],
  [456, 'Kaffeetasse 300 ml', 'Coffee cup 300 ml', 18.9, 'k', 18, 8, 1],
  [528, 'Handschmeichler Becher', 'Pebble tumbler', 13.9, 'k', 16, 6, 1],
  [465, 'Müslischale', 'Cereal bowl', 22.9, 'k', 14, 6, 1],
  [439, 'Boho Schale', 'Boho bowl', 26.9, 'k', 8, 4, 1],
  [438, 'Blumenteller', 'Flower plate', 24.9, 'k', 10, 4, 1],
  [462, 'Katzen-Teller', 'Cat plate', 21.9, 'k', 7, 4, 1],
  [435, 'Teekanne mit Tasse', 'Teapot with cup', 44.9, 'k', 5, 3, 1],
  [445, 'Dose mit Holzdeckel', 'Jar with wooden lid', 21.9, 'k', 6, 4, 1],
  [459, 'Sparschwein Liselotte', 'Piggy bank', 24.9, 'k', 12, 6, 1],
  [451, 'Freddy der Drache', 'Freddy the dragon', 28.9, 'k', 8, 4, 1],
  [471, 'Hase Oskar', 'Oskar the rabbit', 13.9, 'k', 13, 6, 1],
  [452, 'Gaga die Ente', 'Gaga the duck', 11.9, 'k', 5, 6, 1],
  [461, 'Vase Mayflower', 'Mayflower vase', 18.9, 'k', 9, 4, 1],
  [534, 'Mini-Dose Herz', 'Small heart box', 5.9, 'k', 30, 10, 1],
  [482, 'Waffel', 'Waffle', 10.9, 'g', null, 0, 1],
  [491, 'Cappuccino', 'Cappuccino', 4.5, 'g', null, 0, 1],
  [492, 'Latte Macchiato', 'Latte macchiato', 4.5, 'g', null, 0, 1],
  [489, 'Espresso', 'Espresso', 3.9, 'g', null, 0, 1],
  [488, 'Tee', 'Tea', 4.1, 'g', null, 0, 1],
  [505, 'T-Shirt zum Bemalen', 'T-shirt to paint', 16.9, 'm', 15, 5, 1],
  // only in the wholesaler catalogue at first
  [475, 'Tanzende Teekanne', 'Dancing teapot', 48.9, 'k', 0, 2, 0],
  [464, 'Vase Michli', 'Michli vase', 24.9, 'k', 0, 4, 0],
  [537, 'Blumenzwiebel-Vase', 'Bulb vase', 19.9, 'k', 0, 4, 0],
  [460, 'Meeresschildkröte', 'Sea turtle', 28.9, 'k', 0, 4, 0],
  [532, 'Spardose Katze', 'Cat money box', 24.9, 'k', 0, 4, 0],
  [533, 'Spardose Hund', 'Dog money box', 24.9, 'k', 0, 4, 0],
  [476, 'Stern-Schale', 'Star bowl', 17.9, 'k', 0, 4, 0],
  [463, 'Krug Mini Picasso', 'Small jug', 19.9, 'k', 0, 4, 0],
  [454, 'Vase Hurricane', 'Hurricane vase', 27.9, 'k', 0, 4, 0],
  [441, 'Cascade Schale', 'Cascade bowl', 27.9, 'k', 0, 4, 0],
  [525, 'Bistro Becher', 'Bistro tumbler', 22.9, 'k', 0, 6, 0],
  [541, 'Mini-Sparschwein', 'Mini piggy bank', 12.9, 'k', 0, 6, 0]
];
var OFFERS = [
  ['k', 'Keramik bemalen', 'Paint ceramics', '2 Stunden, Farben und Pinsel inklusive', '2 hours, paints and brushes included', ['10:00', '12:30', '15:00', '17:30']],
  ['w', 'Töpfer-Workshop', 'Pottery workshop', '3 Stunden mit Anleitung', '3 hours with a teacher', ['10:00', '17:30']],
  ['b', 'Kindergeburtstag', 'Birthday party', '2,5 Stunden mit eigenem Tisch', '2.5 hours with your own table', ['12:30', '15:00']]
];
var SEATS = 24, DEPOSIT = 10, CASH_FLOAT = 150;
