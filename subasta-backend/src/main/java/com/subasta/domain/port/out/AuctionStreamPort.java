package com.subasta.domain.port.out;import java.util.UUID;import java.util.Map;public interface AuctionStreamPort{void publish(UUID auctionId,Map<String,String> event);}
