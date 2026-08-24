package library.management.service;

import library.management.exception.CapacityFullException;
import library.management.exception.NotFoundException;
import library.management.model.Attendance;
import library.management.model.Member;
import library.management.model.Room;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Owns daily attendance. Enforces live room capacity at check-in and tracks who
 * is currently in the library.
 */
final class AttendanceManager {

    private final List<Attendance> records = new CopyOnWriteArrayList<>();

    synchronized Attendance checkIn(Member member, Room room) {
        if (currentlyInRoom(room.id()) >= room.capacity()) {
            throw new CapacityFullException(room.id());
        }
        Attendance a = new Attendance(member.id(), room.id(), LocalDate.now(), Instant.now());
        records.add(a);
        return a;
    }

    void checkOut(String memberId) {
        records.stream()
                .filter(a -> a.memberId().equals(memberId) && a.checkedIn())
                .findFirst()
                .orElseThrow(() -> new NotFoundException("no open check-in for " + memberId))
                .checkOut(Instant.now());
    }

    int currentlyCheckedIn() {
        return (int) records.stream().filter(Attendance::checkedIn).count();
    }

    private long currentlyInRoom(String roomId) {
        return records.stream().filter(a -> a.checkedIn() && a.roomId().equals(roomId)).count();
    }
}
