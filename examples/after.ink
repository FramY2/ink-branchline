VAR destination = "undecided"
-> station

=== station ===
It is almost midnight. One last departure.
* [Take the ferry #id:ferry]
    ~ destination = "ferry"
    The ferry leaves the harbor.
    -> END
* [Take the train #id:train]
    ~ destination = "train"
    The train pulls out of the station.
    -> END
