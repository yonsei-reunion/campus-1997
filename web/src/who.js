// The cast's ids are numbers: p01 .. p17, in the order blender/people/table.py PEOPLE lists them (the order of the
// faces' cells too).  What a number does not tell is kept here: who is a woman (the women's rig: 1.60 m by the
// model's reckoning where the men are 1.765), and who is not a student.
export const WOMEN = new Set(['p09', 'p10', 'p11', 'p12', 'p13', 'p14', 'p15', 'p17']);
export const PROFESSOR = 'p07', STAFF = ['p08', 'p14'];
export const isWoman = (id) => WOMEN.has(String(id));
export const kindOf = (id) => (id === PROFESSOR ? 'prof' : STAFF.includes(id) ? 'staff' : 'student');
// the height a model stands (m, before a look's or a hero's scale: blender/people/table.py HEIGHT, about the top of
// the hair in shoes), and how tall the person is barefoot (the 1997 survey's 20 - 24 year olds: 고증 4.13.7)
export const tallOf = (id) => (isWoman(id) ? 1.60 : 1.765);
export const statureOf = (id) => (isWoman(id) ? 1.602 : 1.713);
// their eyes over the ground they stand on, in shoes (m: the models' own, as built)
export const eyeOf = (id) => (isWoman(id) ? 1.511 : 1.618);
