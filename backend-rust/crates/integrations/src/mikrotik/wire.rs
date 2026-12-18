//! RouterOS API framing: a sentence is a list of length-prefixed words ending
//! with an empty one. Text is Windows-1252, as the legacy `node-routeros`
//! reads and writes it.

use encoding_rs::WINDOWS_1252;
use tokio::io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt};

use super::Error;

/// Far above any real attribute, low enough that a bad length cannot exhaust
/// memory.
const MAX_WORD: usize = 64 * 1024;
const MAX_WORDS_PER_SENTENCE: usize = 1024;

fn push_length(buffer: &mut Vec<u8>, length: usize) -> Result<(), Error> {
    let length = u32::try_from(length).map_err(|_| Error::Protocol("word too long"))?;
    let bytes = length.to_be_bytes();
    match length {
        0..0x80 => buffer.push(bytes[3]),
        0x80..0x4000 => buffer.extend([bytes[2] | 0x80, bytes[3]]),
        0x4000..0x20_0000 => buffer.extend([bytes[1] | 0xC0, bytes[2], bytes[3]]),
        _ => return Err(Error::Protocol("word too long")),
    }
    Ok(())
}

pub(super) async fn write_sentence<W: AsyncWrite + Unpin>(
    stream: &mut W,
    words: &[&str],
) -> Result<(), Error> {
    let mut buffer = Vec::new();
    for word in words {
        let (bytes, _, _) = WINDOWS_1252.encode(word);
        push_length(&mut buffer, bytes.len())?;
        buffer.extend_from_slice(&bytes);
    }
    buffer.push(0);
    stream.write_all(&buffer).await?;
    stream.flush().await?;
    Ok(())
}

async fn read_length<R: AsyncRead + Unpin>(stream: &mut R) -> Result<usize, Error> {
    let first = stream.read_u8().await?;
    let (extra, mut length) = match first {
        0x00..0x80 => (0, u32::from(first)),
        0x80..0xC0 => (1, u32::from(first & 0x3F)),
        0xC0..0xE0 => (2, u32::from(first & 0x1F)),
        // Longer forms exceed MAX_WORD anyway.
        _ => return Err(Error::Protocol("word too long")),
    };
    for _ in 0..extra {
        length = (length << 8) | u32::from(stream.read_u8().await?);
    }
    usize::try_from(length)
        .ok()
        .filter(|l| *l <= MAX_WORD)
        .ok_or(Error::Protocol("word too long"))
}

pub(super) async fn read_sentence<R: AsyncRead + Unpin>(
    stream: &mut R,
) -> Result<Vec<String>, Error> {
    let mut words = Vec::new();
    loop {
        let length = read_length(stream).await?;
        if length == 0 {
            return Ok(words);
        }
        if words.len() == MAX_WORDS_PER_SENTENCE {
            return Err(Error::Protocol("sentence too long"));
        }
        let mut bytes = vec![0; length];
        stream.read_exact(&mut bytes).await?;
        let (text, _) = WINDOWS_1252.decode_without_bom_handling(&bytes);
        words.push(text.into_owned());
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn lengths_round_trip_across_every_prefix_size() -> Result<(), Error> {
        for size in [1, 0x7F, 0x80, 0x3FFF, 0x4000, MAX_WORD] {
            let word = "a".repeat(size);
            let (mut near, mut far) = tokio::io::duplex(2 * MAX_WORD);
            write_sentence(&mut near, &[&word, "é"]).await?;
            assert_eq!(read_sentence(&mut far).await?, [word, "é".to_owned()]);
        }
        Ok(())
    }

    #[tokio::test]
    async fn refuses_an_oversized_length() {
        let mut input: &[u8] = &[0xF0, 0xFF, 0xFF, 0xFF, 0xFF];
        assert!(matches!(
            read_sentence(&mut input).await,
            Err(Error::Protocol(_))
        ));
    }
}
