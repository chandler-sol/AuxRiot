/**
 * Main genres and the subgenres sellers can tag. A subgenre that fits two main genres is
 * spelled the same in both, so filtering by it finds listings under either one.
 * Renaming anything here needs a migration: listings store these names.
 */
const TREE = `
Trap: Atlanta Trap, Memphis Trap, Melodic Trap, Rage Trap, Plugg, PluggnB, Trap Soul, Latin Trap, Afro Trap, EDM Trap
Drill: Chicago Drill, UK Drill, Brooklyn Drill, Bronx Drill, Jersey Drill, Sample Drill, Melodic Drill, Afro Drill, Latin Drill
Hip-Hop: East Coast, West Coast, Detroit Rap, Memphis Rap, Southern Hip-Hop, G-Funk, Cloud Rap, Alternative Hip-Hop, Jazz Rap, Abstract Hip-Hop
Boom Bap: 90s Boom Bap, East Coast, Jazz Rap, Hardcore Hip-Hop, Underground Hip-Hop, Lo-fi Boom Bap
R&B: 90s R&B, 2000s R&B, Contemporary R&B, Alternative R&B, Neo Soul, Trap Soul, PluggnB, New Jack Swing, Afro R&B, Pop R&B
Soul: Neo Soul, Classic Soul, Philly Soul, Southern Soul, Gospel Soul, Psychedelic Soul, Lo-fi Soul
Lo-fi: Lo-fi Hip-Hop, Lo-fi Boom Bap, Lo-fi Jazz, Lo-fi Soul, Lo-fi House, Lo-fi Pop
Pop: Dance Pop, Synthpop, Electropop, Indie Pop, Bedroom Pop, Hyperpop, K-Pop, Latin Pop, Pop Rock, Pop R&B
Afrobeats: Afropop, Afrofusion, Afroswing, Afropiano, Afro R&B, Afro Trap, Afro Drill, Afro Dancehall
Latin: Latin Trap, Latin Pop, Dembow, Bachata, Salsa, Cumbia, Merengue, Corridos Tumbados, Latin Drill, Baile Funk
Reggaeton: Old School Reggaeton, Perreo, Neoperreo, Pop Reggaeton, Reggaeton Mexa, Cubaton
Dancehall: 90s Dancehall, Digital Dancehall, Modern Dancehall, Trap Dancehall, Afro Dancehall, Shatta, Trinibad
Phonk: Drift Phonk, Phonk House, Rare Phonk, Wave Phonk, Memphis Phonk, Brazilian Phonk
House: Deep House, Tech House, Afro House, Amapiano, Bass House, Progressive House, Melodic House, Garage House, Lo-fi House, Phonk House
EDM: Dubstep, Future Bass, UK Garage, Jersey Club, Trance, Hardstyle, Breakbeat, EDM Trap, Glitch Hop, Future Rave
Techno: Detroit Techno, Acid Techno, Dub Techno, Minimal Techno, Melodic Techno, Hard Techno, Industrial Techno, Hardgroove
Drum & Bass: Liquid DnB, Jump Up, Neurofunk, Jungle, Dancefloor DnB, Minimal DnB, Techstep
Rock: Alternative Rock, Indie Rock, Pop Rock, Pop Punk, Punk Rock, Grunge, Shoegaze, Emo, Hard Rock, Nu Metal
Experimental: Abstract Hip-Hop, Glitch Hop, IDM, Breakcore, Ambient, Drone, Industrial, Leftfield Bass, Hyperpop
Other:`;

export const SUBGENRES: Record<string, string[]> = Object.fromEntries(
	TREE.trim().split('\n').map((line) => {
		const at = line.indexOf(':');
		return [line.slice(0, at), line.slice(at + 1).split(',').map((s) => s.trim()).filter(Boolean)];
	})
);
export const GENRES = Object.keys(SUBGENRES);
export const MAX_SUBGENRES = 3;

/** What a form sent, reduced to real tags that belong to the chosen genre. */
export function pickGenre(f: FormData) {
	const g = String(f.get('genre') ?? '');
	const genre = GENRES.includes(g) ? g : null;
	const subs = [...new Set(f.getAll('subgenres').map(String))].filter((s) => genre && SUBGENRES[genre].includes(s)).slice(0, MAX_SUBGENRES);
	return { genre, subgenres: subs.join(',') };
}
export const splitTags = (s: string | null | undefined) => (s ? s.split(',') : []);
/** "Trap · Rage Trap / Plugg" */
export const genreLine = (genre: string | null, subs: string[]) => [genre, subs.join(' / ')].filter(Boolean).join(' · ');
