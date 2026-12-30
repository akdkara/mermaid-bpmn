import type { DiagramMetadata } from '../types.ts';

export default {
  id: 'bpmn',
  name: 'BPMN Diagram',
  description: 'Draw BPMN 2.0 process, collaboration and conversation diagrams',
  examples: [
    {
      title: 'Order Handling',
      isDefault: true,
      code: `bpmn LR
  pool customer "Customer"
  pool shop "Shop"
    lane sales "Sales"
      start message placed "Order placed"
      user task check "Check order" loop
        boundary timer late "2 days" non-interrupting
      xor stock "In stock?"
      send task remind "Remind clerk"
      end chased "Reminded"
      end message refused "Refused"
      data order "Order" [checked]
    lane warehouse "Warehouse"
      service task reserve "Reserve goods"
      manual task pack "Pack parcel"
      end message shipped "Shipped"
      note law "Pack by hand:\\nfragile goods"
  pool carrier "Carrier"
    start message booked "Booked"
    task drive "Deliver parcel"
    end delivered "Delivered"
  customer -. order .-> placed
  placed --> check --> stock
  stock -- yes --> reserve
  stock -- no --> refused default
  reserve --> pack --> shipped
  late --> remind --> chased
  refused -.-> customer
  pack -. booking .-> booked
  booked --> drive --> delivered
  check ..> order
  law ... pack`,
    },
    {
      title: 'Transaction with Compensation',
      code: `bpmn LR
  start s "Trip asked for"
  transaction booking "Book the trip"
    start bs
    and split
    service task flight "Book flight"
      boundary compensation undoFlight
    service task cancelFlight "Cancel flight" compensation
    service task hotel "Book hotel"
      boundary compensation undoHotel
    service task cancelHotel "Cancel hotel" compensation
    and join
    end be
    bs --> split
    split --> flight --> join
    split --> hotel --> join
    join --> be
    undoFlight ..> cancelFlight
    undoHotel ..> cancelHotel
    boundary cancel failed "Booking failed"
    boundary error broken "Payment error"
  call pay "Charge card"
  subprocess notify "Tell the travellers" multi-instance
  end done "Trip booked"
  end none lost "Not booked"
  end error stopped "Failed"
  s --> booking --> pay --> notify --> done
  failed --> lost
  broken --> stopped`,
    },
  ],
} satisfies DiagramMetadata;
