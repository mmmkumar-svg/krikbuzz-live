package com.krikbuzz.gateway;

import com.krikbuzz.gateway.loadbalancer.LoadBalancerRegistry;
import com.krikbuzz.gateway.loadbalancer.LoadBalancerRegistry.BackendNode;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class LoadBalancerRegistryTest {

    @Test
    void distributesRoundRobinAcrossHealthyNodesAndSkipsUnhealthy() {
        LoadBalancerRegistry registry = new LoadBalancerRegistry(
                "http://localhost:8081",
                "http://localhost:8082",
                "http://localhost:8083",
                "http://localhost:8084",
                "http://localhost:8085,http://localhost:8086",
                "ws://localhost:8085,ws://localhost:8086"
        );

        Set<Integer> seenPorts = new HashSet<>();
        for (int i = 0; i < 4; i++) {
            BackendNode node = registry.nextNode("realtime-ws").orElseThrow();
            seenPorts.add(node.uri().getPort());
        }
        assertEquals(Set.of(8085, 8086), seenPorts);

        // Mark 8085 unhealthy (2 consecutive failures) -> all traffic routes to 8086
        BackendNode first = registry.nextNode("realtime-ws").orElseThrow();
        int targetPort = first.uri().getPort();
        registry.recordFailure(first);
        registry.recordFailure(first);
        assertFalse(first.isHealthy());

        for (int i = 0; i < 5; i++) {
            BackendNode selected = registry.nextNode("realtime-ws").orElseThrow();
            assertNotEquals(targetPort, selected.uri().getPort());
        }
    }
}
