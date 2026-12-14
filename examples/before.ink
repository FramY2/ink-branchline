VAR destination = "undecided"
-> station

=== station ===
Two tickets. One last departure.
* [Take the train #id:train]
    ~ destination = "train"
    The train pulls out of the station.
    -> END
* [Take the ferry #id:ferry]
    ~ destination = "ferry"
    The ferry leaves the harbor.
    -> END
