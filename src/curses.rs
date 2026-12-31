//! Swearing for Hindi dubs. A small translator softens it or takes it literally ("a dick" became
//! "मर्द"), so the words people really use are put in front of it, and checked for afterwards.

struct Curse {
    /// Whole English words or phrases, lower case. Longer phrases come first in the table.
    english: &'static [&'static str],
    /// What to tell the translator.
    say: &'static str,
    /// Any of these in the Hindi line means the swearing survived. Written without nuktas.
    kept: &'static [&'static str],
}

/// Any of these is as strong as the f-word.
const STRONG: &[&str] =
    &["चोद", "चुद", "भोसड", "गांड", "लोड", "लौड", "चूत", "मादर", "बहनच", "भेनच", "झाट", "रंडी"];

const CURSES: &[Curse] = &[
    Curse { english: &["motherfucker", "motherfuckers", "motherfucking"], say: "मादरचोद", kept: STRONG },
    Curse {
        english: &["son of a bitch", "sons of bitches"],
        say: "मादरचोद, or हरामज़ादा",
        kept: &["मादर", "हराम", "चोद", "भोसड", "कुत्ते"],
    },
    Curse {
        english: &["fuck you", "fuck yourself", "fuck yourselves"],
        say: "गांड मरा, or तेरी माँ की चूत",
        kept: STRONG,
    },
    Curse { english: &["fuck off"], say: "भोसड़ी के, निकल यहाँ से", kept: STRONG },
    Curse {
        english: &["dick", "dicks", "dickhead", "dickheads", "prick", "pricks", "cocksucker"],
        say: "लोडू for a person, लौड़ा for the body part",
        kept: &["लोड", "लौड", "लंड", "चूतिय", "गांडू", "भोसड"],
    },
    Curse {
        english: &["asshole", "assholes", "arsehole", "arseholes"],
        say: "गांडू",
        kept: &["गांड", "चूतिय", "लोड", "लौड", "भोसड", "हराम"],
    },
    Curse {
        english: &["bullshit", "horseshit"],
        say: "बकचोदी, or चूतियापा",
        kept: &["चोद", "चूतिय", "गांड", "भोसड"],
    },
    Curse {
        english: &["dumbass", "dumbasses", "jackass", "dipshit", "shithead", "fuckwit", "wanker", "wankers"],
        say: "चूतिया",
        kept: &["चूतिय", "गांडू", "लोड", "लौड", "भोसड"],
    },
    Curse { english: &["cunt", "cunts"], say: "भोसड़ी का", kept: STRONG },
    Curse {
        english: &["whore", "whores", "slut", "sluts"],
        say: "रंडी",
        kept: &["रंडी", "छिनाल", "रांड"],
    },
    Curse {
        english: &["bitch", "bitches"],
        say: "कुतिया, or रंडी",
        kept: &["कुति", "रंडी", "कमीन", "साली", "छिनाल", "चोद", "हराम"],
    },
    Curse {
        english: &["bastard", "bastards"],
        say: "हरामी, or हरामज़ादा",
        kept: &["हराम", "कमीन", "साला", "साले", "चोद", "भोसड"],
    },
    Curse {
        english: &["fuck", "fucks", "fucked", "fucking", "fucker", "fuckers", "fuckin"],
        say: "बहनचोद as an outburst, भोसड़ी का or मादरचोद for a person, चूतियापा or गांड मारना for a mess",
        kept: STRONG,
    },
    Curse {
        english: &["shit", "shitty"],
        say: "बहनचोद or धत् तेरी की as an outburst, चूतियापा for nonsense, घटिया for something bad",
        kept: &["चोद", "चूतिय", "धत", "घटिया", "टट्टी", "गांड", "साला", "साले", "भोसड", "हग", "लोड", "लौड"],
    },
];

/// Lower-case words. A capitalised "Dick" inside a sentence is somebody's name.
fn words(line: &str) -> Vec<String> {
    let mut starts = true;
    let mut out = Vec::new();
    for raw in line.split_whitespace() {
        let w: String = raw.chars().filter(|c| c.is_alphanumeric()).collect();
        let shouted = w.chars().count() > 1 && w.chars().all(|c| !c.is_lowercase());
        let name = w.eq_ignore_ascii_case("dick") && w.starts_with('D') && !starts && !shouted;
        starts = raw.ends_with(['.', '!', '?', '…']);
        if !w.is_empty() {
            out.push(if name { "·".into() } else { w.to_lowercase() });
        }
    }
    out
}

fn found(line: &str) -> Vec<(&'static str, &'static Curse)> {
    let mut words = words(line);
    let mut hits = Vec::new();
    for c in CURSES {
        for e in c.english {
            let phrase: Vec<&str> = e.split(' ').collect();
            while let Some(at) =
                words.windows(phrase.len()).position(|w| w.iter().zip(&phrase).all(|(a, b)| a == b))
            {
                // Used up, so "fuck you" is not also counted as "fuck".
                words[at..at + phrase.len()].fill("·".into());
                hits.push((*e, c));
            }
        }
    }
    hits
}

fn plain(hindi: &str) -> String {
    hindi
        .chars()
        .filter(|c| *c != '\u{93c}')
        .map(|c| match c {
            'ँ' => 'ं',
            '\u{95c}' => 'ड',
            '\u{95d}' => 'ढ',
            c => c,
        })
        .collect()
}

/// Notes for the translator about the swearing in these lines. Empty if there is none.
pub fn notes<'a>(lines: impl Iterator<Item = &'a str>) -> String {
    let mut seen: Vec<&str> = Vec::new();
    let mut out = String::new();
    for (english, curse) in lines.flat_map(found) {
        if !seen.contains(&english) {
            seen.push(english);
            out.push_str(&format!("- \"{english}\": {}\n", curse.say));
        }
    }
    if out.is_empty() {
        return out;
    }
    format!(
        "This film is for adults and the swearing must stay. Hindi speakers would say:\n{out}\
         Fit the word into the grammar of the line. Never soften it and never replace it with a neutral word such as आदमी or मर्द.\n\n"
    )
}

/// The Hindi to use for a curse that got lost between `english` and `hindi`.
pub fn lost(english: &str, hindi: &str) -> Option<(&'static str, &'static str)> {
    let hindi = plain(hindi);
    found(english)
        .into_iter()
        .find(|(_, c)| !c.kept.iter().any(|k| hindi.contains(&plain(k))))
        .map(|(e, c)| (e, c.say))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn swearing_is_found_as_whole_words_once() {
        let all = |l| found(l).into_iter().map(|(e, _)| e).collect::<Vec<_>>();
        assert_eq!(all("Fuck you, you dick!"), ["fuck you", "dick"]);
        assert_eq!(all("He's a son of a bitch."), ["son of a bitch"]);
        assert!(all("Scunthorpe predicts a cockpit class.").is_empty());
        assert!(notes(["Hello there."].into_iter()).is_empty());
        assert!(notes(["What a dick."].into_iter()).contains("लोडू"));
    }

    #[test]
    fn a_man_named_dick_is_not_an_insult() {
        assert!(found("I saw Dick yesterday.").is_empty());
        assert_eq!(found("You are such a DICK").len(), 1);
    }

    #[test]
    fn a_softened_curse_is_noticed() {
        assert_eq!(lost("Your father was a dick.", "तेरा बाप मर्द था।").map(|l| l.0), Some("dick"));
        assert_eq!(lost("Your father was a dick.", "तेरा बाप लोडू था।"), None);
        // Both ways of writing ड़ count.
        assert_eq!(lost("Fuck off!", "भोसड़ी के, निकल!"), None);
        assert_eq!(lost("Fuck off!", "भोस\u{921}\u{93c}ी के, निकल!"), None);
        assert_eq!(lost("Good morning.", "नमस्ते।"), None);
    }
}
