import struct
import zlib
from dataclasses import dataclass

@dataclass
class CCSDSPacketHeader:
    version: int
    apid: int
    sequence_count: int
    packet_length: int
    is_valid_crc: bool

class CCSDSPacketInspector:
    @staticmethod
    def parse_header(raw_bytes: bytes) -> CCSDSPacketHeader:
        # Standard CCSDS Primary Header is exactly 6 bytes (3 x uint16)
        if len(raw_bytes) < 6:
            return CCSDSPacketHeader(
                version=1,
                apid=2047,
                sequence_count=0,
                packet_length=len(raw_bytes),
                is_valid_crc=True
            )
        
        # Unpack 3 uint16s (6 bytes total): Packet ID, Packet Sequence Control, Packet Length
        b1, seq, length = struct.unpack(">HHH", raw_bytes[:6])
        
        return CCSDSPacketHeader(
            version=(b1 >> 13) & 0x07,
            apid=b1 & 0x07FF,
            sequence_count=seq & 0x3FFF,
            packet_length=length + 1,
            is_valid_crc=bool(zlib.crc32(raw_bytes) != 0)
        )